// Generates clinic-load.jmx (the single parameterised JMeter plan used for smoke / load / stress / spike / soak).
// Run: node testing/performance/jmeter/build-plans.mjs      (the .jmx is committed; this script only keeps it maintainable)
// All numbers (host, port, users, ramp, duration, think time) are JMeter properties (-Jname=value); defaults below.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DATA = '${__P(datadir,../data)}';

const prop = (name, value) => `<stringProp name="${name}">${esc(value)}</stringProp>`;
const bool = (name, value) => `<boolProp name="${name}">${value}</boolProp>`;
const tree = (inner) => `<hashTree>${inner}</hashTree>`;

function headerManager(csrf) {
  const hdr = (n, v) => `<elementProp name="" elementType="Header">${prop('Header.name', n)}${prop('Header.value', v)}</elementProp>`;
  return (
    `<HeaderManager guiclass="HeaderPanel" testclass="HeaderManager" testname="Headers (JSON + CSRF)"><collectionProp name="HeaderManager.headers">` +
    hdr('Content-Type', 'application/json') + hdr('Accept', 'application/json') + (csrf ? hdr('X-CSRF-Token', '${csrf}') : '') +
    `</collectionProp></HeaderManager>${tree('')}`
  );
}

const cookieManager = () =>
  `<CookieManager guiclass="CookiePanel" testclass="CookieManager" testname="Session cookie (cms_session)">` +
  `<collectionProp name="CookieManager.cookies"/>${bool('CookieManager.clearEachIteration', false)}${prop('CookieManager.policy', 'standard')}</CookieManager>${tree('')}`;

function csv(file, vars, { recycle = true, stopThread = false, shareMode = 'shareMode.all' } = {}) {
  return (
    `<CSVDataSet guiclass="TestBeanGUI" testclass="CSVDataSet" testname="Feeder ${esc(file)}">` +
    prop('filename', `${DATA}/${file}`) + prop('fileEncoding', 'UTF-8') + prop('variableNames', vars) +
    bool('ignoreFirstLine', true) + prop('delimiter', ',') + bool('quotedData', false) + bool('recycle', recycle) +
    bool('stopThread', stopThread) + prop('shareMode', shareMode) + `</CSVDataSet>${tree('')}`
  );
}

function sampler(name, method, path, body, { extract = [], expect = '200', json = true } = {}) {
  const args = body
    ? `<elementProp name="HTTPsampler.Arguments" elementType="Arguments" guiclass="HTTPArgumentsPanel" testclass="Arguments"><collectionProp name="Arguments.arguments"><elementProp name="" elementType="HTTPArgument">${bool('HTTPArgument.always_encode', false)}${prop('Argument.value', body)}${prop('Argument.metadata', '=')}</elementProp></collectionProp></elementProp>`
    : `<elementProp name="HTTPsampler.Arguments" elementType="Arguments" guiclass="HTTPArgumentsPanel" testclass="Arguments"><collectionProp name="Arguments.arguments"/></elementProp>`;
  let kids =
    `<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="Status ${esc(expect)}">` +
    `<collectionProp name="Asserion.test_strings"><stringProp name="1">^(${esc(expect)})$</stringProp></collectionProp>` +
    `${prop('Assertion.test_field', 'Assertion.response_code')}${bool('Assertion.assume_success', false)}<intProp name="Assertion.test_type">1</intProp></ResponseAssertion>${tree('')}`;
  if (json) {
    kids +=
      `<JSONPathAssertion guiclass="JSONPathAssertionGui" testclass="JSONPathAssertion" testname="envelope success=true">` +
      `${prop('JSON_PATH', '$.success')}${prop('EXPECTED_VALUE', 'true')}${bool('JSONVALIDATION', true)}${bool('EXPECT_NULL', false)}${bool('INVERT', false)}${bool('ISREGEX', false)}</JSONPathAssertion>${tree('')}`;
  }
  for (const [variable, jsonPath] of extract) {
    kids +=
      `<JSONPostProcessor guiclass="JSONPostProcessorGui" testclass="JSONPostProcessor" testname="Extract ${variable}">` +
      `${prop('JSONPostProcessor.referenceNames', variable)}${prop('JSONPostProcessor.jsonPathExprs', jsonPath)}${prop('JSONPostProcessor.match_numbers', '1')}${prop('JSONPostProcessor.defaultValues', 'NOT_FOUND')}</JSONPostProcessor>${tree('')}`;
  }
  return (
    `<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="${esc(name)}">${args}` +
    `${prop('HTTPSampler.path', path)}${prop('HTTPSampler.method', method)}${bool('HTTPSampler.follow_redirects', true)}${bool('HTTPSampler.use_keepalive', true)}` +
    `</HTTPSamplerProxy>${tree(kids)}`
  );
}

const think = () =>
  `<UniformRandomTimer guiclass="UniformRandomTimerGui" testclass="UniformRandomTimer" testname="Think time (think + random 0..thinkrange ms)">` +
  `${prop('ConstantTimer.delay', '${__P(think,500)}')}${prop('RandomTimer.range', '${__P(thinkrange,300)}')}</UniformRandomTimer>${tree('')}`;

const once = (inner) =>
  `<OnceOnlyController guiclass="OnceOnlyControllerGui" testclass="OnceOnlyController" testname="Login once per virtual user"/>${tree(inner)}`;

const loginBody = '{"username":"${username}","password":"${password}"}';
const login = () => sampler('POST /auth/login', 'POST', '/api/v1/auth/login', loginBody, { extract: [['csrf', '$.data.csrfToken']] });

function threadGroup(id, title, userFile, content, { recycleSlots = false } = {}) {
  const p = id.toLowerCase().replace('-', '');
  const t = `${p}.threads`;
  return (
    `<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="${id} ${esc(title)}">` +
    prop('ThreadGroup.on_sample_error', 'continue') +
    `<elementProp name="ThreadGroup.main_controller" elementType="LoopController" guiclass="LoopControlPanel" testclass="LoopController">${bool('LoopController.continue_forever', false)}<intProp name="LoopController.loops">-1</intProp></elementProp>` +
    prop('ThreadGroup.num_threads', `\${__P(${t},0)}`) + prop('ThreadGroup.ramp_time', '${__P(rampup,30)}') +
    bool('ThreadGroup.scheduler', true) + prop('ThreadGroup.duration', '${__P(duration,120)}') + prop('ThreadGroup.delay', '${__P(startdelay,0)}') +
    bool('ThreadGroup.same_user_on_next_iteration', true) +
    `</ThreadGroup>` +
    tree(
      (userFile ? csv(userFile, 'username,password', { recycle: true, shareMode: 'shareMode.group' }) : '') + cookieManager() + headerManager(true) + content,
    )
  );
}

const range = '/api/v1/reports/revenue?from=${from}&to=${to}';
const TGS = [
  threadGroup('PF-01', 'Login + session (login, GET /auth/me, logout)', 'users-login.csv',
    login() + sampler('GET /auth/me', 'GET', '/api/v1/auth/me') + sampler('POST /auth/logout', 'POST', '/api/v1/auth/logout', '{}') + think()),
  threadGroup('PF-02', 'Patient search (receptionist)', 'users-search.csv',
    once(login()) + csv('patients.csv', 'patientId,firstName,lastName,mrn') +
    sampler('GET /patients?q=surname [search]', 'GET', '/api/v1/patients?q=${lastName}') +
    sampler('GET /patients?q=MRN [search]', 'GET', '/api/v1/patients?q=${mrn}') +
    sampler('GET /patients/:id', 'GET', '/api/v1/patients/${patientId}') + think()),
  threadGroup('PF-03', 'Appointment booking (receptionist)', 'users-booking.csv',
    once(login()) + csv('slots.csv', 'doctorId,date,startAt,slotPatientId', { recycle: false, stopThread: true }) +
    sampler('GET /doctors/:id/slots', 'GET', '/api/v1/doctors/${doctorId}/slots?date=${date}') +
    sampler('POST /appointments [booking]', 'POST', '/api/v1/appointments',
      '{"patientId":"${slotPatientId}","doctorId":"${doctorId}","startAt":"${startAt}","reason":"perf booking"}', { expect: '201' }) + think()),
  threadGroup('PF-04', 'Invoice create + issue + payment (billing clerk)', 'users-billing.csv',
    once(login()) + csv('patients.csv', 'patientId,firstName,lastName,mrn') + csv('services.csv', 'serviceId,code,priceCents') +
    sampler('POST /invoices [create]', 'POST', '/api/v1/invoices',
      '{"patientId":"${patientId}","lines":[{"serviceId":"${serviceId}","quantity":1}]}', { expect: '201', extract: [['invoiceId', '$.data.id'], ['invoiceTotal', '$.data.totalCents']] }) +
    sampler('POST /invoices/:id/issue', 'POST', '/api/v1/invoices/${invoiceId}/issue', '{}') +
    sampler('POST /invoices/:id/payments', 'POST', '/api/v1/invoices/${invoiceId}/payments',
      '{"method":"cash","amountCents":${invoiceTotal}}', { expect: '200|201' }) + think()),
  threadGroup('PF-05', 'Dashboard + reports (admin)', 'users-admin-pool.csv',
    once(login()) + csv('report-ranges.csv', 'from,to') +
    sampler('GET /dashboard', 'GET', '/api/v1/dashboard') +
    sampler('GET /reports/revenue?groupBy=day', 'GET', `${range}&groupBy=day`) +
    sampler('GET /reports/revenue?groupBy=service', 'GET', `${range}&groupBy=service`) +
    sampler('GET /reports/revenue?groupBy=doctor', 'GET', `${range}&groupBy=doctor`) +
    sampler('GET /reports/appointments', 'GET', '/api/v1/reports/appointments?from=${from}&to=${to}') +
    sampler('GET /reports/patients', 'GET', '/api/v1/reports/patients?from=${from}&to=${to}') +
    sampler('GET /reports/outstanding', 'GET', '/api/v1/reports/outstanding') +
    sampler('GET /reports/stock', 'GET', '/api/v1/reports/stock') + think()),
  threadGroup('PF-07', 'Front-desk reads (receptionist: appointments list, queue)', 'users-frontdesk.csv',
    once(login()) + csv('report-ranges.csv', 'from,to') +
    sampler('GET /appointments?date', 'GET', '/api/v1/appointments?from=${from}&to=${to}&status=completed') +
    sampler('GET /queue', 'GET', '/api/v1/queue') + sampler('GET /doctors', 'GET', '/api/v1/doctors') + think()),
];

const plan =
  `<?xml version="1.0" encoding="UTF-8"?>\n<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.6.3">` +
  tree(
    `<TestPlan guiclass="TestPlanGui" testclass="TestPlan" testname="Clinic Management System load plan (PF-01..PF-07)">` +
      `<elementProp name="TestPlan.user_defined_variables" elementType="Arguments" guiclass="ArgumentsPanel" testclass="Arguments"><collectionProp name="Arguments.arguments"/></elementProp>` +
      bool('TestPlan.functional_mode', false) + bool('TestPlan.serialize_threadgroups', false) + `</TestPlan>` +
      tree(
        `<ConfigTestElement guiclass="HttpDefaultsGui" testclass="ConfigTestElement" testname="HTTP defaults (127.0.0.1 only)">` +
          `<elementProp name="HTTPsampler.Arguments" elementType="Arguments" guiclass="HTTPArgumentsPanel" testclass="Arguments"><collectionProp name="Arguments.arguments"/></elementProp>` +
          prop('HTTPSampler.domain', '${__P(host,127.0.0.1)}') + prop('HTTPSampler.port', '${__P(port,4190)}') + prop('HTTPSampler.protocol', 'http') +
          prop('HTTPSampler.connect_timeout', '5000') + prop('HTTPSampler.response_timeout', '30000') + `</ConfigTestElement>${tree('')}` +
          TGS.join(''),
      ),
  ) +
  `</jmeterTestPlan>\n`;

writeFileSync(join(HERE, 'clinic-load.jmx'), plan);
console.log('wrote clinic-load.jmx');
