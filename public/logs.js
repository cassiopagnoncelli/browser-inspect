(function () {
  const clearForm = document.getElementById("clear-logs-form");
  if (!clearForm) return;
  clearForm.addEventListener("submit", (event) => {
    const confirmed = window.confirm("Clear all stored logs from the database?");
    if (!confirmed) {
      event.preventDefault();
    }
  });
})();
