import { Component, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import Nav from './components/Nav';
import Home from './pages/Home';
import Explorer from './pages/Explorer';
import DriverMode from './pages/DriverMode';
import RoutePlanner from './pages/RoutePlanner';
import Dashboard from './pages/Dashboard';

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto mt-20 max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <h1 className="font-display text-xl font-bold text-red-800">This page hit a problem</h1>
        <p className="mt-2 text-sm text-red-700">{this.state.error.message}</p>
        <button className="btn-primary mt-4" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}

function NotFound() {
  return (
    <div className="mx-auto mt-24 max-w-md text-center">
      <h1 className="font-display text-3xl font-bold">Lost in the forest</h1>
      <p className="mt-2 text-forest-600">That page does not exist.</p>
      <a href="/" className="btn-primary mt-6">
        Back home
      </a>
    </div>
  );
}

export default function App() {
  return (
    <div className="flex min-h-full flex-col">
      <Nav />
      <main className="flex-1">
        <Boundary>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<Explorer />} />
            <Route path="/driver" element={<DriverMode />} />
            <Route path="/route" element={<RoutePlanner />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Boundary>
      </main>
    </div>
  );
}
