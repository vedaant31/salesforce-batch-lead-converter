document.addEventListener('DOMContentLoaded', () => {
  const statusBadge = document.getElementById('statusBadge');
  const runBtn = document.getElementById('runBtn');
  const resultMessage = document.getElementById('resultMessage');

  // Check connection status when popup opens
  chrome.runtime.sendMessage({ action: 'checkConnection' }, (response) => {
    if (response && response.connected) {
      statusBadge.textContent = 'Connected to Salesforce';
      statusBadge.className = 'status-badge';
      runBtn.disabled = false;
    } else {
      statusBadge.textContent = 'Disconnected (Open a Salesforce Tab)';
      statusBadge.className = 'status-badge disconnected';
      runBtn.disabled = true;
    }
  });

  runBtn.addEventListener('click', () => {
    // Gather inputs
    const payload = {
      contactHandling: document.getElementById('contactHandling').value,
      accountHandling: document.getElementById('accountHandling').value,
      createOpportunity: document.getElementById('createOpportunity').value === 'true',
      notifyEmail: document.getElementById('notifyEmail').value
    };

    // UI state loading
    runBtn.classList.add('loading');
    runBtn.disabled = true;
    resultMessage.className = 'result-message';
    resultMessage.textContent = '';

    // Send payload to background script to execute the REST API call
    chrome.runtime.sendMessage({ action: 'runBatch', payload }, (response) => {
      runBtn.classList.remove('loading');
      runBtn.disabled = false;

      if (response && response.success) {
        resultMessage.textContent = 'Batch Started Successfully! Job ID: ' + response.jobId;
        resultMessage.className = 'result-message success';
      } else {
        resultMessage.textContent = 'Error: ' + (response ? response.error : 'Unknown error');
        resultMessage.className = 'result-message error';
      }
    });
  });
});
