// The website only needs installation status. Keep the editor and its styles off these pages.
function announceInstallation() {
  window.postMessage({ type: 'PROPAR_EXTENSION_INSTALLED' }, window.location.origin);
}

window.addEventListener('message', (event: MessageEvent) => {
  if (event.source === window && event.origin === window.location.origin && event.data?.type === 'PROPAR_EXTENSION_PING') {
    announceInstallation();
  }
});
announceInstallation();
