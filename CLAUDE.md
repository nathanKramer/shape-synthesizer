# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a web-based Shape Synthesizer that converts geometric shapes into audio waveforms using Fourier decomposition. Users can draw closed shapes with vertices, and the application generates audio by analyzing the shape's geometry and synthesizing harmonics based on the Fourier coefficients of the shape's radius function in polar coordinates.

## How to Run

This is a client-side web application with no build process:

1. Open `index.html` in a web browser
2. The application runs entirely in the browser using vanilla JavaScript and Web Audio API

## Core Architecture

### Main Classes and Data Flow

1. **Vertex/CenterPoint**: Basic geometric primitives with rendering and hit detection
2. **Shape**: Container for vertices that can be drawn, manipulated, and analyzed
   - Supports point-in-polygon detection for shape dragging
   - Can be moved as a unit or have individual vertices manipulated
3. **Layer**: Wrapper around Shape with additive/subtractive properties
   - First layer is additive (contributes positive Fourier coefficients)
   - Additional layers are subtractive by default (contribute negative coefficients)
4. **AudioSynthesizer**: Core audio engine that performs Fourier analysis and synthesis
   - Converts shape vertices to polar coordinates relative to center point
   - Computes discrete Fourier transform on radius function
   - Combines multiple layers using coefficient summation/subtraction
   - Generates audio using Web Audio API oscillators
5. **ShapeEditor**: Main controller that manages UI, canvas rendering, and coordinates between layers and audio

### Audio Synthesis Pipeline

The key innovation is converting 2D shapes to audio:
1. Shape vertices → polar coordinates (radius vs angle)
2. Discrete Fourier Transform on radius function → harmonic coefficients
3. Multiple layers combined with additive/subtractive mixing
4. Coefficients → oscillator frequencies and amplitudes
5. Real-time Web Audio API synthesis

### Layer System

- Each layer contains one shape and has additive/subtractive properties
- Layer combination happens at the Fourier coefficient level before audio synthesis
- Visual indicators show active layer (blue highlight) and subtractive layers (red minus sign)
- Only closed shapes with 3+ vertices contribute to audio

### Interactive Features

- **Vertex manipulation**: Click and drag individual vertices (12px click radius for forgiveness)
- **Shape dragging**: Click inside closed shapes to move entire shape
- **Waveform interaction**: Click/drag on waveform preview to show corresponding angle indicator on shape
- **Real-time audio**: All modifications immediately update the synthesized audio

### Canvas and Rendering

- Main canvas (800x600) for shape editing with multiple layers
- Spectrum analyzer canvas shows real-time frequency content
- Waveform preview canvas shows one cycle of synthesized waveform
- Cursor states indicate interaction mode (crosshair/grab/move/grabbing)

## Key Implementation Details

### Fourier Analysis
- Shapes must be closed (3+ vertices) to generate audio
- Vertices sorted by angle to ensure proper polar coordinate ordering
- Up to 20 harmonics (configurable via `maxHarmonics`)
- Magnitude threshold filtering to remove insignificant coefficients

### Layer Combination Algorithm
- Coefficients with same frequency are summed (additive) or subtracted (subtractive)
- Phase relationships preserved using strongest signal's phase
- Final magnitude always positive for audio synthesis
- Debug logging available in browser console

### Mouse Interaction Priority
1. Vertex dragging (highest priority)
2. Shape dragging (if click inside closed shape)
3. Vertex creation (if shape not closed)
4. Deselection (if click outside)

The application is designed for real-time interaction with immediate audio feedback, making it both a creative tool and an educational demonstration of Fourier analysis applied to geometric shapes.