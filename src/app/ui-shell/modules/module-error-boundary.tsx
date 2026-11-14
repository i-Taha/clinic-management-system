/* eslint-disable @typescript-eslint/naming-convention -- React class lifecycle names are mandated by the framework */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Banner } from '../../../shared/ui-kit';

interface Props {
  moduleName: string;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/** Per-module error boundary: a crash in one module's screens never takes down the shell or other modules (G-26). */
export class ModuleErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, _info: ErrorInfo): void {
    // Only the message name is logged; component stacks could contain PHI-bearing props.
    // eslint-disable-next-line no-console -- browser-side diagnostics only
    console.error(`UI module "${this.props.moduleName}" crashed: ${error.name}`);
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <Banner kind="error" title={`${this.props.moduleName} is temporarily unavailable`}>
          This section hit a problem. Other sections still work. Try reloading the page; if it continues, tell
          your administrator.
        </Banner>
      );
    }
    return this.props.children;
  }
}
