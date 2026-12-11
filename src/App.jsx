import { useState } from 'react';
import Performances from './Performances';
import Report from './Report';

export default function App() {
  const [tab, setTab] = useState('performances');

  return (
    <div className="app">
      <h1>Athlete Central</h1>
      <p className="subtitle">Rowing erg results · CS348 · Jane Billa</p>

      <div className="tabs">
        <button
          className={tab === 'performances' ? 'active' : ''}
          onClick={() => setTab('performances')}
        >
          Results
        </button>
        <button
          className={tab === 'report' ? 'active' : ''}
          onClick={() => setTab('report')}
        >
          Report
        </button>
      </div>

      {/* Both pages stay mounted so the report keeps its filters between tabs */}
      <div style={{ display: tab === 'performances' ? 'block' : 'none' }}>
        <Performances />
      </div>
      <div style={{ display: tab === 'report' ? 'block' : 'none' }}>
        <Report active={tab === 'report'} />
      </div>
    </div>
  );
}
