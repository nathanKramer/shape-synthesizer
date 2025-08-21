export class CanvasRenderer {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
    }
    
    draw() {
        this.editor.ctx.clearRect(0, 0, this.editor.canvas.width, this.editor.canvas.height);
        
        // Draw all layers
        this.editor.layers.forEach(layer => {
            const isDragging = this.editor.draggedShape === layer;
            const isRotating = isDragging && this.editor.isRotating;
            const isResizing = isDragging && this.editor.isResizing;
            layer.draw(this.editor.ctx, this.editor.selectedAngle, isDragging, isRotating, isResizing);
        });
    }
}