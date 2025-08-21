import { ShapeEditor } from './editor/ShapeEditor.js';

// Global editor variable for HTML onclick handlers
let editor;

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    editor = new ShapeEditor(canvas);
    
    // Make editor globally accessible for HTML onclick handlers
    window.editor = editor;
});

// Export for modules that need direct access
export { editor };