export class CenterPoint {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 3;
    }
    
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#333';
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    
    moveTo(x, y) {
        this.x = x;
        this.y = y;
    }
}