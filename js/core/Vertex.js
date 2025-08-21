export class Vertex {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 6;
        this.clickRadius = 12; // Larger hit area for easier clicking
        this.selected = false;
        this.dragging = false;
    }
    
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.selected ? '#4caf50' : '#ff6b6b';
        ctx.fill();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    contains(x, y) {
        const dx = x - this.x;
        const dy = y - this.y;
        return Math.sqrt(dx * dx + dy * dy) <= this.clickRadius;
    }
    
    moveTo(x, y) {
        this.x = x;
        this.y = y;
    }
}