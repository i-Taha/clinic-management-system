// NBomber load scenarios mirroring the JMeter plan: PF-01 login, PF-02 search, PF-03 booking, PF-04 invoice, PF-05 reports,
// PF-07 front-desk reads. PF-06 (mixed day) = the five role scenarios run together with a 10/6/4/3/2 virtual-user mix (= 25).
// Env: PERF_BASE_URL, PERF_DATA_DIR (CSV feeders), PERF_REPORT_DIR, PERF_SOAK_MINUTES.   Arg: --stage smoke|ramp|constant25|spike|stress|soak
// Every HTTP call is also appended to <report>/results.jtl (JMeter CSV layout) so scripts/analyze-jtl.mjs reads both tools alike.
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Text;
using System.Text.Json;
using NBomber.Contracts;
using NBomber.Contracts.Stats;
using NBomber.CSharp;

var stage = args.SkipWhile(a => a != "--stage").Skip(1).FirstOrDefault() ?? "smoke";
Env.Init(stage);

// scenario name -> VU weight in the mixed day (sums to 25)
var mix = new (string Name, int Weight, Func<ScenarioProps> Build)[] {
    ("PF02_search", 10, Scenarios.Search), ("PF03_booking", 6, Scenarios.Booking), ("PF07_frontdesk", 4, Scenarios.FrontDesk),
    ("PF04_invoice", 3, Scenarios.Invoice), ("PF05_reports", 2, Scenarios.Reports),
};
int Users(int weight, double factor) => Math.Max(1, (int)Math.Round(weight * factor));
LoadSimulation[] Sims(string name, int w) => stage switch {
    "smoke" => new[] { Simulation.KeepConstant(1, TimeSpan.FromSeconds(30)) },
    // ramp 0 -> 25 over 2 min, then hold (hold 3 min here; strategy target 10 min)
    "ramp" => new[] { Simulation.RampingConstant(Users(w, 1), TimeSpan.FromMinutes(2)), Simulation.KeepConstant(Users(w, 1), TimeSpan.FromMinutes(3)) },
    "constant25" => new[] { Simulation.KeepConstant(Users(w, 1), TimeSpan.FromMinutes(5)) },
    // baseline 5 users -> 100 users in 10 s, hold 60 s, back to 5
    "spike" => new[] { Simulation.KeepConstant(Users(w, 0.2), TimeSpan.FromSeconds(20)), Simulation.RampingConstant(Users(w, 4), TimeSpan.FromSeconds(10)),
                       Simulation.KeepConstant(Users(w, 4), TimeSpan.FromSeconds(60)), Simulation.RampingConstant(Users(w, 0.2), TimeSpan.FromSeconds(10)),
                       Simulation.KeepConstant(Users(w, 0.2), TimeSpan.FromSeconds(30)) },
    // +25 users every 2 minutes up to 200 (k = 1..8)
    "stress" => Enumerable.Range(1, 8).SelectMany(k => new LoadSimulation[] {
                    Simulation.RampingConstant(Users(w, k), TimeSpan.FromSeconds(10)), Simulation.KeepConstant(Users(w, k), TimeSpan.FromSeconds(110)) }).ToArray(),
    "soak" => new[] { Simulation.RampingConstant(Users(w, 1), TimeSpan.FromSeconds(30)), Simulation.KeepConstant(Users(w, 1), TimeSpan.FromMinutes(Env.SoakMinutes)) },
    _ => throw new ArgumentException($"unknown stage {stage}"),
};

var scenarios = mix.Select(m => m.Build().WithLoadSimulations(Sims(m.Name, m.Weight))).ToList();
if (stage == "smoke") scenarios.Add(Scenarios.Login().WithLoadSimulations(Simulation.KeepConstant(1, TimeSpan.FromSeconds(30))));
if (stage == "constant25") scenarios.Add(Scenarios.Login().WithLoadSimulations(Simulation.KeepConstant(5, TimeSpan.FromMinutes(5)))); // login side-load: 5 VUs

NBomberRunner.RegisterScenarios(scenarios.ToArray())
    .WithReportFolder(Env.ReportDir).WithReportFileName("nbomber-" + stage)
    .WithReportFormats(ReportFormat.Html, ReportFormat.Md, ReportFormat.Csv)
    .Run();
File.WriteAllLines(Path.Combine(Env.ReportDir, "results.jtl"),
    new[] { "timeStamp,elapsed,label,responseCode,responseMessage,threadName,dataType,success,failureMessage,bytes,sentBytes,grpThreads,allThreads" }.Concat(Env.Log));
Console.WriteLine($"booking slots skipped (feeder exhausted): {Env.SlotsSkipped}");

sealed class Vu {
    public HttpClient Http = default!;
    public string Csrf = "";
    public bool LoggedIn;
}

static class Env {
    public static string BaseUrl = "", DataDir = "", ReportDir = "";
    public static int SoakMinutes, ThinkMs;
    public static string[][] Patients = [], Slots = [], Services = [], Ranges = [];
    public static Dictionary<string, string[][]> Pools = new();
    public static long SlotCursor = -1, SlotsSkipped;
    public static ConcurrentQueue<string> Log = new();
    static ConcurrentDictionary<string, long> lastSeen = new();
    static ConcurrentDictionary<string, Vu> vus = new();
    static readonly Stopwatch Clock = Stopwatch.StartNew();
    static readonly long EpochStart = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    static string[][] Csv(string f) => File.ReadAllLines(Path.Combine(DataDir, f)).Skip(1).Where(l => l.Length > 0).Select(l => l.Split(',')).ToArray();
    public static void Init(string stage) {
        BaseUrl = Environment.GetEnvironmentVariable("PERF_BASE_URL") ?? "http://127.0.0.1:4190";
        DataDir = Environment.GetEnvironmentVariable("PERF_DATA_DIR") ?? Path.GetFullPath("../../data");
        ReportDir = Environment.GetEnvironmentVariable("PERF_REPORT_DIR") ?? Path.GetFullPath("../../reports/nbomber-adhoc");
        SoakMinutes = int.Parse(Environment.GetEnvironmentVariable("PERF_SOAK_MINUTES") ?? "10");
        ThinkMs = stage is "stress" or "spike" ? 500 : 1000;
        Directory.CreateDirectory(ReportDir);
        Patients = Csv("patients.csv"); Slots = Csv("slots.csv"); Services = Csv("services.csv"); Ranges = Csv("report-ranges.csv");
        foreach (var (k, f) in new[] { ("login", "users-login.csv"), ("search", "users-search.csv"), ("booking", "users-booking.csv"),
                                       ("frontdesk", "users-frontdesk.csv"), ("billing", "users-billing.csv"), ("admin", "users-admin-pool.csv") }) Pools[k] = Csv(f);
    }
    public static long SlotsSkippedCount => SlotsSkipped;
    public static Vu GetVu(string key) => vus.GetOrAdd(key, _ => new Vu {
        Http = new HttpClient(new SocketsHttpHandler { CookieContainer = new CookieContainer(), UseCookies = true }) { BaseAddress = new Uri(BaseUrl), Timeout = TimeSpan.FromSeconds(30) } });
    public static string[] UserFor(string pool, IScenarioContext ctx) => Pools[pool][ctx.ScenarioInfo.InstanceNumber % Pools[pool].Length];
    public static string[] Pick(string[][] rows, IScenarioContext ctx) => rows[ctx.Random.Next(rows.Length)];
    public static Task Think(IScenarioContext ctx) => Task.Delay(ThinkMs + ctx.Random.Next(0, 300));

    /// One HTTP call: status + envelope check, JTL line, NBomber response. onOk receives the "data" element.
    public static async Task<Response<object>> Call(IScenarioContext ctx, Vu vu, string label, HttpMethod method, string path, string? body = null, Action<JsonElement>? onOk = null, params int[] okCodes) {
        var ok = okCodes.Length == 0 ? new[] { 200 } : okCodes;
        var t0 = Clock.ElapsedMilliseconds;
        var req = new HttpRequestMessage(method, path);
        if (body != null) req.Content = new StringContent(body, Encoding.UTF8, "application/json");
        if (method != HttpMethod.Get && vu.Csrf != "") req.Headers.TryAddWithoutValidation("X-CSRF-Token", vu.Csrf);
        int status = 0, bytes = 0; var good = false; var msg = "";
        try {
            using var resp = await vu.Http.SendAsync(req);
            var text = await resp.Content.ReadAsStringAsync();
            status = (int)resp.StatusCode; bytes = text.Length;
            if (ok.Contains(status)) {
                using var doc = JsonDocument.Parse(text);
                good = doc.RootElement.TryGetProperty("success", out var s) && s.GetBoolean();
                if (good) onOk?.Invoke(doc.RootElement.GetProperty("data")); else msg = "envelope-success-false";
            } else msg = $"status-{status}";
        } catch (Exception e) { msg = e.GetType().Name; }
        var now = Clock.ElapsedMilliseconds;
        lastSeen[$"{ctx.ScenarioInfo.ScenarioName}-{ctx.ScenarioInfo.InstanceNumber}"] = now;
        var active = lastSeen.Count(kv => now - kv.Value < 5000);
        Log.Enqueue($"{EpochStart + t0},{now - t0},\"{label}\",{status},{(good ? "OK" : "FAIL")},{ctx.ScenarioInfo.ScenarioName},text,{good.ToString().ToLower()},{msg},{bytes},0,1,{active}");
        return good ? Response.Ok(statusCode: status.ToString(), sizeBytes: bytes) : Response.Fail(statusCode: status.ToString(), message: msg);
    }

    public static async Task EnsureLogin(IScenarioContext ctx, Vu vu, string pool, bool force = false) {
        if (vu.LoggedIn && !force) return;
        var user = UserFor(pool, ctx);
        vu.Csrf = "";
        await Step.Run("POST /auth/login", ctx, () => Call(ctx, vu, "POST /auth/login", HttpMethod.Post, "/api/v1/auth/login",
            JsonSerializer.Serialize(new { username = user[0], password = user[1] }), d => { vu.Csrf = d.GetProperty("csrfToken").GetString()!; }));
        vu.LoggedIn = vu.Csrf != "";
    }
}

static class Scenarios {
    static ScenarioProps Make(string name, string pool, Func<IScenarioContext, Vu, Task> iteration) =>
        Scenario.Create(name, async ctx => {
            var vu = Env.GetVu($"{name}-{ctx.ScenarioInfo.InstanceNumber}");
            await Env.EnsureLogin(ctx, vu, pool);
            if (!vu.LoggedIn) { await Task.Delay(1000); return Response.Fail(message: "login failed"); }
            await iteration(ctx, vu);
            await Env.Think(ctx);
            return Response.Ok();
        }).WithoutWarmUp();

    static Task Get(IScenarioContext c, Vu v, string label, string path) => Step.Run(label, c, () => Env.Call(c, v, label, HttpMethod.Get, path));

    public static ScenarioProps Login() => Scenario.Create("PF01_login", async ctx => {
        var vu = Env.GetVu($"PF01-{ctx.ScenarioInfo.InstanceNumber}");
        await Env.EnsureLogin(ctx, vu, "login", force: true);
        await Get(ctx, vu, "GET /auth/me", "/api/v1/auth/me");
        await Step.Run("POST /auth/logout", ctx, () => Env.Call(ctx, vu, "POST /auth/logout", HttpMethod.Post, "/api/v1/auth/logout", "{}"));
        vu.LoggedIn = false;
        await Env.Think(ctx);
        return Response.Ok();
    }).WithoutWarmUp();

    public static ScenarioProps Search() => Make("PF02_search", "search", async (c, v) => {
        var p = Env.Pick(Env.Patients, c);
        await Get(c, v, "GET /patients?q=surname [search]", $"/api/v1/patients?q={p[2]}");
        await Get(c, v, "GET /patients?q=MRN [search]", $"/api/v1/patients?q={p[3]}");
        await Get(c, v, "GET /patients/:id", $"/api/v1/patients/{p[0]}");
    });

    public static ScenarioProps Booking() => Make("PF03_booking", "booking", async (c, v) => {
        var i = Interlocked.Increment(ref Env.SlotCursor);
        if (i >= Env.Slots.Length) { Interlocked.Increment(ref Env.SlotsSkipped); return; }
        var s = Env.Slots[i]; // doctorId, date, startAt, patientId
        await Get(c, v, "GET /doctors/:id/slots", $"/api/v1/doctors/{s[0]}/slots?date={s[1]}");
        var body = JsonSerializer.Serialize(new { patientId = s[3], doctorId = s[0], startAt = s[2], reason = "perf booking" });
        await Step.Run("POST /appointments [booking]", c, () => Env.Call(c, v, "POST /appointments [booking]", HttpMethod.Post, "/api/v1/appointments", body, null, 201));
    });

    public static ScenarioProps Invoice() => Make("PF04_invoice", "billing", async (c, v) => {
        var p = Env.Pick(Env.Patients, c); var svc = Env.Pick(Env.Services, c);
        string id = "", total = "0";
        var body = JsonSerializer.Serialize(new { patientId = p[0], lines = new[] { new { serviceId = svc[0], quantity = 1 } } });
        await Step.Run("POST /invoices [create]", c, () => Env.Call(c, v, "POST /invoices [create]", HttpMethod.Post, "/api/v1/invoices", body,
            d => { id = d.GetProperty("id").GetString()!; total = d.GetProperty("totalCents").GetInt64().ToString(); }, 201));
        if (id == "") return;
        await Step.Run("POST /invoices/:id/issue", c, () => Env.Call(c, v, "POST /invoices/:id/issue", HttpMethod.Post, $"/api/v1/invoices/{id}/issue", "{}"));
        await Step.Run("POST /invoices/:id/payments", c, () => Env.Call(c, v, "POST /invoices/:id/payments", HttpMethod.Post, $"/api/v1/invoices/{id}/payments", $"{{\"method\":\"cash\",\"amountCents\":{total}}}", null, 200, 201));
    });

    public static ScenarioProps Reports() => Make("PF05_reports", "admin", async (c, v) => {
        var r = Env.Pick(Env.Ranges, c); var q = $"from={r[0]}&to={r[1]}";
        await Get(c, v, "GET /dashboard", "/api/v1/dashboard");
        foreach (var g in new[] { "day", "service", "doctor" }) await Get(c, v, $"GET /reports/revenue?groupBy={g}", $"/api/v1/reports/revenue?{q}&groupBy={g}");
        await Get(c, v, "GET /reports/appointments", $"/api/v1/reports/appointments?{q}");
        await Get(c, v, "GET /reports/patients", $"/api/v1/reports/patients?{q}");
        await Get(c, v, "GET /reports/outstanding", "/api/v1/reports/outstanding");
        await Get(c, v, "GET /reports/stock", "/api/v1/reports/stock");
    });

    public static ScenarioProps FrontDesk() => Make("PF07_frontdesk", "frontdesk", async (c, v) => {
        var r = Env.Pick(Env.Ranges, c);
        await Get(c, v, "GET /appointments?date", $"/api/v1/appointments?from={r[0]}&to={r[1]}&status=completed");
        await Get(c, v, "GET /queue", "/api/v1/queue");
        await Get(c, v, "GET /doctors", "/api/v1/doctors");
    });
}
