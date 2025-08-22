import { Vertex } from './Vertex.js';
import { CenterPoint } from './CenterPoint.js';

export class Shape {
    constructor() {
        this.vertices = [];
        this.closed = false;
        this.centerPoint = null;
    }
    
    addVertex(x, y) {
        const vertex = new Vertex(x, y);
        this.vertices.push(vertex);
        return vertex;
    }
    
    insertVertexOnEdge(x, y) {
        if (this.vertices.length < 2) {
            return this.addVertex(x, y);
        }
        
        let closestEdge = null;
        let closestDistance = Infinity;
        let closestPoint = null;
        
        // Find the closest edge to the click point
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex1 = this.vertices[i];
            const vertex2 = this.vertices[(i + 1) % this.vertices.length];
            
            const edgeInfo = this.getClosestPointOnEdge(x, y, vertex1, vertex2);
            if (edgeInfo.distance < closestDistance) {
                closestDistance = edgeInfo.distance;
                closestEdge = i;
                closestPoint = edgeInfo.point;
            }
        }
        
        // Only insert if the click is reasonably close to an edge (within 20 pixels)
        if (closestDistance < 20 && closestEdge !== null) {
            const newVertex = new Vertex(closestPoint.x, closestPoint.y);
            // Insert the new vertex after the first vertex of the closest edge
            this.vertices.splice(closestEdge + 1, 0, newVertex);
            return newVertex;
        }
        
        return null;
    }
    
    getClosestPointOnEdge(px, py, vertex1, vertex2) {
        const x1 = vertex1.x, y1 = vertex1.y;
        const x2 = vertex2.x, y2 = vertex2.y;
        
        // Vector from vertex1 to vertex2
        const dx = x2 - x1;
        const dy = y2 - y1;
        
        // Vector from vertex1 to click point
        const dpx = px - x1;
        const dpy = py - y1;
        
        // Project click point onto the edge line
        const edgeLength = dx * dx + dy * dy;
        if (edgeLength === 0) {
            // Degenerate edge (two vertices at same position)
            return { point: { x: x1, y: y1 }, distance: Math.sqrt(dpx * dpx + dpy * dpy) };
        }
        
        const t = Math.max(0, Math.min(1, (dpx * dx + dpy * dy) / edgeLength));
        
        // Closest point on the edge
        const closestX = x1 + t * dx;
        const closestY = y1 + t * dy;
        
        // Distance from click point to closest point on edge
        const distance = Math.sqrt((px - closestX) * (px - closestX) + (py - closestY) * (py - closestY));
        
        return { point: { x: closestX, y: closestY }, distance };
    }
    
    removeVertex(vertex) {
        const index = this.vertices.indexOf(vertex);
        if (index !== -1) {
            this.vertices.splice(index, 1);
        }
    }
    
    getVertexAt(x, y) {
        for (let i = this.vertices.length - 1; i >= 0; i--) {
            if (this.vertices[i].contains(x, y)) {
                return this.vertices[i];
            }
        }
        return null;
    }
    
    getEdgeAt(x, y, tolerance = 8) {
        if (this.vertices.length < 2) return null;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex1 = this.vertices[i];
            const vertex2 = this.vertices[(i + 1) % this.vertices.length];
            
            const edgeInfo = this.getClosestPointOnEdge(x, y, vertex1, vertex2);
            if (edgeInfo.distance <= tolerance) {
                return {
                    index: i,
                    vertex1: vertex1,
                    vertex2: vertex2,
                    closestPoint: edgeInfo.point,
                    distance: edgeInfo.distance
                };
            }
        }
        return null;
    }
    
    draw(ctx, selectedAngle = null) {
        if (this.vertices.length < 2) {
            if (this.centerPoint) {
                this.centerPoint.draw(ctx);
            }
            this.vertices.forEach(vertex => vertex.draw(ctx));
            return;
        }
        
        ctx.beginPath();
        ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
        
        for (let i = 1; i < this.vertices.length; i++) {
            ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
        }
        
        if (this.closed && this.vertices.length > 2) {
            ctx.closePath();
            ctx.fillStyle = 'rgba(135, 206, 235, 0.3)';
            ctx.fill();
        }
        
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        this.vertices.forEach(vertex => vertex.draw(ctx));
        
        if (this.centerPoint) {
            this.centerPoint.draw(ctx);
        }
        
        // Draw angle indicator if selected
        if (selectedAngle !== null && this.centerPoint && this.closed) {
            this.drawAngleIndicator(ctx, selectedAngle);
        }
    }
    
    drawAngleIndicator(ctx, angle) {
        if (!this.centerPoint) return;
        
        const centerX = this.centerPoint.x;
        const centerY = this.centerPoint.y;
        
        // Calculate the radius to draw the indicator line
        const maxRadius = Math.max(
            ...this.vertices.map(v => {
                const dx = v.x - centerX;
                const dy = v.y - centerY;
                return Math.sqrt(dx * dx + dy * dy);
            })
        );
        
        // Extend line beyond the shape
        const indicatorRadius = maxRadius + 30;
        
        // Calculate end point of the indicator line
        const endX = centerX + Math.cos(angle) * indicatorRadius;
        const endY = centerY + Math.sin(angle) * indicatorRadius;
        
        // Draw the indicator line
        ctx.save();
        ctx.strokeStyle = '#ff6b6b';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        
        // Draw a small circle at the end
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(endX, endY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    
    close() {
        if (this.vertices.length > 2) {
            this.closed = true;
        }
    }
    
    clear() {
        this.vertices = [];
        this.closed = false;
        this.centerPoint = null;
    }
    
    setCenterPoint(x, y) {
        this.centerPoint = new CenterPoint(x, y);
    }
    
    createCircle(centerX, centerY, radius, numVertices = 16) {
        this.clear();
        this.setCenterPoint(centerX, centerY);
        
        for (let i = 0; i < numVertices; i++) {
            const angle = (i / numVertices) * Math.PI * 2;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            this.addVertex(x, y);
        }
        
        this.closed = true;
    }
    
    createSquare(centerX, centerY, size) {
        this.clear();
        this.setCenterPoint(centerX, centerY);
        
        const halfSize = size / 2;
        
        // Create square vertices (clockwise from top-right)
        this.addVertex(centerX + halfSize, centerY - halfSize); // Top-right
        this.addVertex(centerX + halfSize, centerY + halfSize); // Bottom-right
        this.addVertex(centerX - halfSize, centerY + halfSize); // Bottom-left
        this.addVertex(centerX - halfSize, centerY - halfSize); // Top-left
        
        this.closed = true;
    }
    
    createTriangle(centerX, centerY, radius) {
        this.clear();
        this.setCenterPoint(centerX, centerY);
        
        // Create equilateral triangle vertices (with top vertex pointing up)
        for (let i = 0; i < 3; i++) {
            const angle = (i / 3) * Math.PI * 2 - Math.PI / 2; // Start from top (-π/2)
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            this.addVertex(x, y);
        }
        
        this.closed = true;
    }
    
    deselectAll() {
        this.vertices.forEach(vertex => vertex.selected = false);
    }
    
    isPointInside(x, y) {
        if (!this.closed || this.vertices.length < 3) return false;
        
        // Ray casting algorithm to determine if point is inside polygon
        let inside = false;
        let j = this.vertices.length - 1;
        
        for (let i = 0; i < this.vertices.length; j = i++) {
            const xi = this.vertices[i].x;
            const yi = this.vertices[i].y;
            const xj = this.vertices[j].x;
            const yj = this.vertices[j].y;
            
            if (((yi > y) !== (yj > y)) && 
                (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        
        return inside;
    }
    
    moveShape(deltaX, deltaY) {
        // Move all vertices by the delta amount
        this.vertices.forEach(vertex => {
            vertex.x += deltaX;
            vertex.y += deltaY;
        });
        
        // Center point stays static - don't move it
        // This way moving shapes changes their relationship to the fixed center
    }
    
    rotateShape(angle, rotationCenter) {
        // Rotate all vertices around the specified center point
        const centerX = rotationCenter.x;
        const centerY = rotationCenter.y;
        
        this.vertices.forEach(vertex => {
            // Translate to origin relative to rotation center
            const x = vertex.x - centerX;
            const y = vertex.y - centerY;
            
            // Apply rotation
            const rotatedX = x * Math.cos(angle) - y * Math.sin(angle);
            const rotatedY = x * Math.sin(angle) + y * Math.cos(angle);
            
            // Translate back
            vertex.x = rotatedX + centerX;
            vertex.y = rotatedY + centerY;
        });
    }
    
    scaleShape(scaleFactor, scaleCenter) {
        // Scale all vertices relative to the specified center point
        const centerX = scaleCenter.x;
        const centerY = scaleCenter.y;
        
        this.vertices.forEach(vertex => {
            // Translate to origin relative to scale center
            const x = vertex.x - centerX;
            const y = vertex.y - centerY;
            
            // Apply scaling
            const scaledX = x * scaleFactor;
            const scaledY = y * scaleFactor;
            
            // Translate back
            vertex.x = scaledX + centerX;
            vertex.y = scaledY + centerY;
        });
    }
}