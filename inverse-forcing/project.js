const choices = document.querySelector('.choices');
choices.hidden = false;
function selectBenchmark(selected) {
  for (const button of choices.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden = button !== selected;
  }
}
for (const button of choices.querySelectorAll('button')) {
  button.addEventListener('click', () => selectBenchmark(button));
}
selectBenchmark(choices.querySelector('[aria-pressed="true"]'));

const copy = document.getElementById('copy');
copy.hidden = false;
let reset;
copy.addEventListener('click', async () => {
  const code = document.querySelector('#citation code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    copy.textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren(code);
    copy.textContent = 'Text selected';
  }
  clearTimeout(reset);
  reset = setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 2200);
});
