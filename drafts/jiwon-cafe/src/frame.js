// Use the same menu, icons, native dialog and button delegation as a gallery
// visit. A gallery build already supplies its own markup and module.
if (!document.querySelector('#ww-guide')) {
  document.body.dataset.wwWork = 'jiwon-cafe'
  document.body.prepend(document.querySelector('#cafe-frame').content)
  await import('../../../projects/shared/work-controls.js')
}
