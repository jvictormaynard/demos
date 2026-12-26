const $ = (id) => document.getElementById(id), open = {};
async function unlock(name, pass) {
  const b = new Uint8Array(await (await fetch(`../files/${name}.locked`)).arrayBuffer());
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b.slice(0, 16), iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(16, 28) }, key, b.slice(28));
}
const buttons = [...document.querySelectorAll("[data-file]")];
$("unlock").addEventListener("submit", async (e) => {
  e.preventDefault(); $("msg").textContent = "Checking the password";
  try {
    await Promise.all(buttons.map(async (b) => { open[b.dataset.file] = await unlock(b.dataset.file, $("pass").value.trim()); }));
    buttons.forEach((b) => { b.disabled = false; }); $("msg").textContent = "Open. You can download the files now.";
  } catch (err) { $("msg").textContent = err.name === "OperationError" ? "That password doesn't open these files." : "The files didn't load. Try again."; }
});
buttons.forEach((b) => b.addEventListener("click", () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([open[b.dataset.file]])); a.download = b.dataset.file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}));
