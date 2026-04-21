import { useState, useEffect } from 'react';

function App() {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success' | 'error', message: string }

  const [form, setForm] = useState({
    contactHandling: 'overwrite_blanks',
    accountHandling: 'exact_name',
    createOpportunity: false,
    notifyEmail: ''
  });

  useEffect(() => {
    // Check connection on mount if running inside extension
    if (window.chrome && chrome.runtime) {
      chrome.runtime.sendMessage({ action: 'checkConnection' }, (response) => {
        if (response && response.connected) {
          setConnected(true);
        }
      });
    }
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (value === 'true' ? true : value === 'false' ? false : value)
    }));
  };

  const handleRun = () => {
    if (!window.chrome || !chrome.runtime) {
      setResult({ type: 'error', message: 'Extension environment not found.' });
      return;
    }

    setLoading(true);
    setResult(null);

    chrome.runtime.sendMessage({ action: 'runBatch', payload: form }, (response) => {
      setLoading(false);
      if (response && response.success) {
        setResult({ type: 'success', message: 'Batch Started Successfully! Job ID: ' + response.jobId });
      } else {
        setResult({ type: 'error', message: 'Error: ' + (response?.error || 'Unknown error') });
      }
    });
  };

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <h1>Lead Converter</h1>
          <p>Trigger Dynamic Batch Conversion</p>
          <div className={`status-badge ${!connected ? 'disconnected' : ''}`}>
            {connected ? 'Connected to Salesforce' : 'Disconnected (Open a Salesforce Tab)'}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="contactHandling">Existing Contacts</label>
          <select 
            id="contactHandling" 
            name="contactHandling" 
            value={form.contactHandling} 
            onChange={handleChange}
          >
            <option value="overwrite_blanks">Merge (Fill Blanks Only)</option>
            <option value="overwrite_all">Merge (Overwrite All Fields)</option>
            <option value="skip">Skip Conversion</option>
            <option value="create_duplicate">Create Duplicate Contact</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="accountHandling">Existing Accounts</label>
          <select 
            id="accountHandling" 
            name="accountHandling" 
            value={form.accountHandling} 
            onChange={handleChange}
          >
            <option value="exact_name">Match on Exact Company Name</option>
            <option value="fuzzy_name">Match on domain / keywords</option>
            <option value="create_new">Always Create New Account</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="createOpportunity">Create Opportunity?</label>
          <select 
            id="createOpportunity" 
            name="createOpportunity" 
            value={form.createOpportunity.toString()} 
            onChange={handleChange}
          >
            <option value="false">No (Do Not Create)</option>
            <option value="true">Yes</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="notifyEmail">Notify Upon Completion</label>
          <input 
            type="email" 
            id="notifyEmail" 
            name="notifyEmail" 
            placeholder="admin@example.com" 
            value={form.notifyEmail}
            onChange={handleChange}
          />
        </div>

        <button 
          className="btn-primary" 
          onClick={handleRun} 
          disabled={!connected || loading}
        >
          {loading ? <div className="loader"></div> : <span>Run Batch Conversion</span>}
        </button>

        {result && (
          <div className={`result-message ${result.type}`}>
            {result.message}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
