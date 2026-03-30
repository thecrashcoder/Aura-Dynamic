'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'motion/react';
import * as THREE from 'three';
import Link from 'next/link';

// --- Global Styles & Fonts ---
const GlobalStyles = () => (
  <style dangerouslySetInnerHTML={{
    __html: `
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Space+Grotesk:wght@300;400;500;700&family=JetBrains+Mono:wght@400;700&display=swap');

      :root {
        --color-void: #050505;
        --color-charcoal: #111111;
        --color-surface: #1A1A1A;
        --color-border: #2A2A2A;
        --color-accent: #4F9EFF;
        --color-white: #FFFFFF;
        --color-muted: #888888;
        --color-data: #00FF88;
      }

      body {
        background-color: var(--color-void);
        color: var(--color-white);
        font-family: 'Space Grotesk', sans-serif;
        overflow-x: hidden;
        margin: 0;
      }

      h1, h2, h3, h4, h5, h6, .font-display {
        font-family: 'Orbitron', sans-serif;
        letter-spacing: -0.02em;
      }

      .font-mono {
        font-family: 'JetBrains Mono', monospace;
      }

      .glass-panel {
        background: rgba(26, 26, 26, 0.4);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.05);
      }
    `
  }} />
);

// --- 3D Network Sphere Component ---
const NetworkSphereCanvas = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);

  const initAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyzer = audioCtx.createAnalyser();
      analyzer.fftSize = 256;
      source.connect(analyzer);
      analyzerRef.current = analyzer;
      dataArrayRef.current = new Uint8Array(analyzer.frequencyBinCount);
      setAudioEnabled(true);
    } catch (e) {
      console.error("Audio init failed", e);
    }
  };

  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 4);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);

    const group = new THREE.Group();
    scene.add(group);

    // Generate Nodes
    const numNodes = 400;
    const radius = 1.4;
    const basePositions: THREE.Vector3[] = [];
    const currentPositions: THREE.Vector3[] = [];
    const velocities: THREE.Vector3[] = [];

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(numNodes * 3);
    const colors = new Float32Array(numNodes * 3);

    const baseColor = new THREE.Color(0x1A3A5C);
    const activeColor = new THREE.Color(0x00FF88);

    for (let i = 0; i < numNodes; i++) {
      const phi = Math.acos(1 - 2 * (i + 0.5) / numNodes);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;

      const x = Math.cos(theta) * Math.sin(phi) * radius;
      const y = Math.sin(theta) * Math.sin(phi) * radius;
      const z = Math.cos(phi) * radius;

      const pos = new THREE.Vector3(x, y, z);
      basePositions.push(pos.clone());
      currentPositions.push(pos.clone());
      velocities.push(new THREE.Vector3(0, 0, 0));

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      colors[i * 3] = baseColor.r;
      colors[i * 3 + 1] = baseColor.g;
      colors[i * 3 + 2] = baseColor.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Use a circular texture for points to make them look like glowing nodes
    const canvas2d = document.createElement('canvas');
    canvas2d.width = 32; canvas2d.height = 32;
    const ctx = canvas2d.getContext('2d')!;
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.2, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    const texture = new THREE.CanvasTexture(canvas2d);

    const material = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      map: texture,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geometry, material);
    group.add(points);

    // Generate Edges
    const edges: { a: number, b: number }[] = [];
    for (let i = 0; i < numNodes; i++) {
      const distances = [];
      for (let j = 0; j < numNodes; j++) {
        if (i !== j) {
          distances.push({ index: j, dist: basePositions[i].distanceTo(basePositions[j]) });
        }
      }
      distances.sort((a, b) => a.dist - b.dist);
      // Connect to 3 nearest neighbors
      for (let k = 0; k < 3; k++) {
        if (i < distances[k].index) { // Avoid duplicate edges
          edges.push({ a: i, b: distances[k].index });
        }
      }
    }

    const edgePositions = new Float32Array(edges.length * 6);
    const edgeColors = new Float32Array(edges.length * 6);
    const edgeGeometry = new THREE.BufferGeometry();
    edgeGeometry.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
    edgeGeometry.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));

    const edgeMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending
    });
    const lines = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    group.add(lines);

    // Invisible sphere for raycasting
    const invisibleSphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius + 0.2, 32, 32),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    group.add(invisibleSphere);

    // Interaction state
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-100, -100);
    let targetPoint: THREE.Vector3 | null = null;

    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let targetRotation = { x: 0, y: 0 };
    let currentRotation = { x: 0, y: 0 };
    let targetZoom = 4;
    let currentZoom = 4;

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (!isDragging) return;
      const deltaMove = {
        x: e.clientX - previousMousePosition.x,
        y: e.clientY - previousMousePosition.y
      };
      targetRotation.y += deltaMove.x * 0.005;
      targetRotation.x += deltaMove.y * 0.005;
      
      targetRotation.x = Math.max(-Math.PI/3, Math.min(Math.PI/3, targetRotation.x));
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => { isDragging = false; };
    const onMouseLeave = () => { 
      isDragging = false; 
      mouse.x = -100;
      mouse.y = -100;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoom += e.deltaY * 0.005;
      targetZoom = Math.max(2.5, Math.min(8, targetZoom));
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    container.addEventListener('mouseleave', onMouseLeave);
    container.addEventListener('wheel', onWheel, { passive: false });

    // Animation Loop
    let animationFrameId: number;
    const animate = (time: number) => {
      animationFrameId = requestAnimationFrame(animate);

      // Audio processing
      let audioPulse = 0;
      if (analyzerRef.current && dataArrayRef.current) {
        analyzerRef.current.getByteFrequencyData(dataArrayRef.current as any);
        let sum = 0;
        for (let i = 0; i < dataArrayRef.current.length; i++) sum += dataArrayRef.current[i];
        audioPulse = (sum / dataArrayRef.current.length) / 255.0;
      }

      // Raycasting
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(invisibleSphere);
      targetPoint = intersects.length > 0 ? intersects[0].point : null;

      // Update Nodes
      const posAttr = geometry.attributes.position;
      const colAttr = geometry.attributes.color;

      for (let i = 0; i < numNodes; i++) {
        const basePos = basePositions[i];
        const currentPos = currentPositions[i];
        const vel = velocities[i];

        // Calculate target position and color
        let targetPos = basePos.clone();
        let targetCol = baseColor.clone();
        let pullStrength = 0;

        if (targetPoint) {
          const distToMouse = basePos.distanceTo(targetPoint);
          if (distToMouse < 0.8) {
            pullStrength = 1.0 - (distToMouse / 0.8);
            targetPos.lerp(targetPoint, pullStrength * 0.4);
            targetCol.lerp(activeColor, pullStrength);
          }
        }

        // Apply audio pulse
        if (audioPulse > 0.05) {
          const pulseOffset = basePos.clone().normalize().multiplyScalar(audioPulse * 0.3 * (1 + Math.sin(time * 0.005 + i) * 0.5));
          targetPos.add(pulseOffset);
          targetCol.lerp(activeColor, audioPulse * 0.8);
        }

        // Spring physics
        const force = targetPos.clone().sub(currentPos).multiplyScalar(0.1);
        vel.add(force);
        vel.multiplyScalar(0.8); // Damping
        currentPos.add(vel);

        posAttr.setXYZ(i, currentPos.x, currentPos.y, currentPos.z);

        // Smooth color transition
        const currentCol = new THREE.Color(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i));
        currentCol.lerp(targetCol, 0.1);
        colAttr.setXYZ(i, currentCol.r, currentCol.g, currentCol.b);
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      // Update Edges
      const edgePosAttr = edgeGeometry.attributes.position;
      const edgeColAttr = edgeGeometry.attributes.color;

      for (let i = 0; i < edges.length; i++) {
        const a = edges[i].a;
        const b = edges[i].b;

        const posA = currentPositions[a];
        const posB = currentPositions[b];

        edgePosAttr.setXYZ(i * 2, posA.x, posA.y, posA.z);
        edgePosAttr.setXYZ(i * 2 + 1, posB.x, posB.y, posB.z);

        // Edge color based on node colors
        const colA = new THREE.Color(colAttr.getX(a), colAttr.getY(a), colAttr.getZ(a));
        const colB = new THREE.Color(colAttr.getX(b), colAttr.getY(b), colAttr.getZ(b));

        edgeColAttr.setXYZ(i * 2, colA.r, colA.g, colA.b);
        edgeColAttr.setXYZ(i * 2 + 1, colB.r, colB.g, colB.b);
      }

      edgePosAttr.needsUpdate = true;
      edgeColAttr.needsUpdate = true;

      // Smooth rotation interpolation
      currentRotation.x += (targetRotation.x - currentRotation.x) * 0.1;
      currentRotation.y += (targetRotation.y - currentRotation.y) * 0.1;
      
      // Auto-rotate if not interacting
      if (!isDragging) {
        targetRotation.y += 0.001;
      }

      group.rotation.x = currentRotation.x;
      group.rotation.y = currentRotation.y;

      // Smooth zoom interpolation
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camera.position.z = currentZoom;

      renderer.render(scene, camera);
    };
    animate(0);

    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      group.position.x = window.innerWidth >= 768 ? 1.5 : 0;
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('mouseleave', onMouseLeave);
      container.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(animationFrameId);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      edgeGeometry.dispose();
      edgeMaterial.dispose();
      texture.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full z-10 cursor-grab active:cursor-grabbing">
      <canvas ref={canvasRef} className="w-full h-full outline-none" />
      {!audioEnabled && (
        <div className="absolute bottom-8 right-8 z-20">
          <button 
            onClick={initAudio}
            className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono backdrop-blur-md transition-all flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-[#00FF88] animate-pulse" />
            Enable Audio Reactivity
          </button>
        </div>
      )}
    </div>
  );
};

// --- Main Page Component ---
export default function AuraLandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('mousemove', handleMouseMove);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <div className="min-h-screen selection:bg-[#4F9EFF] selection:text-white relative">
      <GlobalStyles />
      
      {/* Hover Reactive Background */}
      <div 
        className="pointer-events-none fixed inset-0 z-[100] transition-opacity duration-300"
        style={{
          background: `radial-gradient(800px circle at ${mousePos.x}px ${mousePos.y}px, rgba(79, 158, 255, 0.08), transparent 40%)`
        }}
      />

      {/* Navigation */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-500 ${scrolled ? 'glass-panel py-4' : 'py-6'}`}>
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          <div className="font-display font-bold text-xl tracking-widest" style={{ color: 'var(--color-accent)' }}>
            AURA
          </div>
          <div className="hidden md:flex gap-8 text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
            <a href="#vision" className="hover:text-white transition-colors">Vision</a>
            <a href="#tech" className="hover:text-white transition-colors">Technology</a>
            <a href="#specs" className="hover:text-white transition-colors">Specs</a>
          </div>
          <Link href="/pre-order" className="px-5 py-2 rounded-full text-sm font-bold border transition-all hover:bg-white hover:text-black" style={{ borderColor: 'var(--color-border)' }}>
            Pre-order
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-24 md:pt-32 pb-12 md:pb-20 px-6 min-h-[100svh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_50%,rgba(79,158,255,0.05)_0%,transparent_50%)]" />
        
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.5, delay: 0.5 }}
          className="absolute inset-0 z-10"
        >
          <NetworkSphereCanvas />
        </motion.div>
        
        <div className="max-w-7xl mx-auto w-full relative z-20 pointer-events-none">
          <motion.div 
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.2, delayChildren: 0.2 }
              }
            }}
            className="text-left max-w-2xl"
          >
            <motion.h1 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} 
              className="font-display text-5xl md:text-7xl lg:text-8xl font-bold tracking-tighter mb-6 leading-none pointer-events-auto"
            >
              Global <br/><span style={{ color: 'var(--color-accent)' }}>Knowledge.</span>
            </motion.h1>
            <motion.p 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} 
              className="text-lg md:text-xl max-w-xl mb-10 pointer-events-auto" style={{ color: 'var(--color-muted)' }}
            >
              Query the graph. Watch reasoning paths light up across geographic and topical clusters. The world&apos;s context, visualized.
            </motion.p>
            <motion.div 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} 
              className="flex flex-wrap gap-4 pointer-events-auto"
            >
              <button className="px-8 py-4 rounded-full text-sm font-bold bg-white text-black hover:scale-105 transition-transform duration-300">
                Explore Graph
              </button>
              <button className="px-8 py-4 rounded-full text-sm font-bold border transition-all hover:bg-white/10" style={{ borderColor: 'var(--color-border)' }}>
                Documentation
              </button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="vision" className="relative py-16 md:py-32 px-6 min-h-[100svh] flex items-center">
        <div className="max-w-7xl mx-auto w-full">
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.15 } }
              }}
            >
              <motion.h2 
                variants={{ hidden: { opacity: 0, x: -30 }, visible: { opacity: 1, x: 0, transition: { duration: 0.8 } } }} 
                className="font-display text-4xl md:text-5xl font-bold mb-6"
              >
                Context is <br/>Everything.
              </motion.h2>
              <motion.p 
                variants={{ hidden: { opacity: 0, x: -30 }, visible: { opacity: 1, x: 0, transition: { duration: 0.8 } } }} 
                className="text-lg mb-8" style={{ color: 'var(--color-muted)' }}
              >
                Powered by our proprietary Neural Engine, Aura One continuously analyzes your environment, biometrics, and schedule to deliver proactive assistance before you even ask.
              </motion.p>
              <motion.ul 
                variants={{ hidden: { opacity: 0, x: -30 }, visible: { opacity: 1, x: 0, transition: { duration: 0.8 } } }} 
                className="space-y-4 font-mono text-sm" style={{ color: 'var(--color-data)' }}
              >
                <motion.li variants={{ hidden: { opacity: 0, x: -20 }, visible: { opacity: 1, x: 0 } }} className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" /> 120Hz Biometric Sampling
                </motion.li>
                <motion.li variants={{ hidden: { opacity: 0, x: -20 }, visible: { opacity: 1, x: 0 } }} className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" /> Spatial Audio Processing
                </motion.li>
                <motion.li variants={{ hidden: { opacity: 0, x: -20 }, visible: { opacity: 1, x: 0 } }} className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" /> Sub-10ms Latency
                </motion.li>
              </motion.ul>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.8 }}
              className="glass-panel p-8 md:p-12 rounded-3xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-[#4F9EFF] opacity-10 blur-[100px] rounded-full" />
              <div className="font-mono text-xs mb-4" style={{ color: 'var(--color-muted)' }}>SYSTEM_LOG // NEURAL_SYNC</div>
              <div className="space-y-4">
                {[
                  { t: '08:42', msg: 'Heart rate elevated. Suggesting deep breathing exercise.' },
                  { t: '09:15', msg: 'Meeting approaching. Muting notifications.' },
                  { t: '12:30', msg: 'Location: Cafe. Enhancing voice isolation.' }
                ].map((log, i) => (
                  <div key={i} className="flex gap-4 border-b pb-4 last:border-0" style={{ borderColor: 'var(--color-border)' }}>
                    <span style={{ color: 'var(--color-accent)' }}>{log.t}</span>
                    <span className="text-sm">{log.msg}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section id="tech" className="relative py-16 md:py-32 px-6 min-h-[100svh] flex items-center border-t" style={{ borderColor: 'var(--color-border)' }}>
        <div className="max-w-7xl mx-auto w-full">
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.8 }}
              className="relative aspect-square rounded-full flex items-center justify-center overflow-hidden order-last md:order-none"
              style={{ background: 'radial-gradient(circle, rgba(79,158,255,0.1) 0%, transparent 70%)' }}
            >
              <div className="absolute inset-0 border border-dashed rounded-full animate-[spin_20s_linear_infinite]" style={{ borderColor: 'var(--color-border)' }} />
              <div className="absolute inset-8 border border-dashed rounded-full animate-[spin_15s_linear_infinite_reverse]" style={{ borderColor: 'var(--color-border)' }} />
              <div className="w-32 h-32 rounded-full flex items-center justify-center glass-panel z-10">
                <div className="w-16 h-16 rounded-full bg-[#4F9EFF] animate-pulse blur-md" />
              </div>
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.15 } }
              }}
            >
              <motion.h2 
                variants={{ hidden: { opacity: 0, x: 30 }, visible: { opacity: 1, x: 0, transition: { duration: 0.8 } } }} 
                className="font-display text-4xl md:text-5xl font-bold mb-6"
              >
                AuraOS. <br/>The Invisible Interface.
              </motion.h2>
              <motion.p 
                variants={{ hidden: { opacity: 0, x: 30 }, visible: { opacity: 1, x: 0, transition: { duration: 0.8 } } }} 
                className="text-lg mb-8" style={{ color: 'var(--color-muted)' }}
              >
                No screens to tap. No apps to open. AuraOS uses subtle haptics, spatial audio, and contextual awareness to interact with you only when necessary.
              </motion.p>
              
              <div className="space-y-6">
                {[
                  { title: 'Haptic Vocabulary', desc: 'Learn a new language of subtle vibrations that convey information without looking.' },
                  { title: 'Spatial Audio Cues', desc: 'Directional sound guides you, alerts you, and whispers information directly into your ear.' },
                  { title: 'Predictive Actions', desc: 'AuraOS learns your routines and automates tasks before you even realize you need them done.' }
                ].map((feature, i) => (
                  <motion.div 
                    key={i} 
                    variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5 } } }} 
                    className="flex gap-4"
                  >
                    <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 glass-panel font-mono text-sm" style={{ color: 'var(--color-accent)' }}>
                      0{i + 1}
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold mb-2">{feature.title}</h3>
                      <p className="text-sm" style={{ color: 'var(--color-muted)' }}>{feature.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Tech Specs Section */}
      <section id="specs" className="relative py-16 md:py-32 px-6 min-h-[100svh] flex items-center border-t" style={{ borderColor: 'var(--color-border)' }}>
        <div className="max-w-7xl mx-auto w-full">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { staggerChildren: 0.2 } }
            }}
            className="text-center mb-12 md:mb-20"
          >
            <motion.h2 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} 
              className="font-display text-4xl md:text-5xl font-bold mb-6"
            >
              Engineering <br/>Marvel.
            </motion.h2>
            <motion.p 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} 
              className="text-lg max-w-2xl mx-auto" style={{ color: 'var(--color-muted)' }}
            >
              Every millimeter of Aura One is optimized for performance, comfort, and invisibility.
            </motion.p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 md:gap-8">
            {[
              { title: 'Neural Engine', desc: 'Custom 4nm silicon capable of 15 TOPS for on-device AI processing without cloud dependency.', stat: '15 TOPS' },
              { title: 'Battery Life', desc: 'High-density solid-state battery provides multi-day usage on a single 20-minute charge.', stat: '72 Hours' },
              { title: 'Materials', desc: 'Aerospace-grade titanium chassis with a sapphire crystal display for ultimate durability.', stat: 'Titanium' }
            ].map((spec, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: i * 0.2 }}
                className="glass-panel p-8 rounded-3xl"
              >
                <div className="font-mono text-3xl mb-4" style={{ color: 'var(--color-accent)' }}>{spec.stat}</div>
                <h3 className="font-display text-xl font-bold mb-3">{spec.title}</h3>
                <p className="text-sm" style={{ color: 'var(--color-muted)' }}>{spec.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="relative py-16 md:py-32 px-6 min-h-[100svh] flex flex-col justify-center text-center border-t overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_100%,rgba(79,158,255,0.05)_0%,transparent_50%)]" />
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.2 } }
          }}
          className="max-w-3xl mx-auto w-full relative z-10"
        >
          <motion.div 
            variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } }} 
            className="font-mono text-sm mb-6" style={{ color: 'var(--color-accent)' }}
          >
            [ INITIALIZING SEQUENCE ]
          </motion.div>
          <motion.h2 
            variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } }} 
            className="font-display text-4xl md:text-6xl font-bold mb-8"
          >
            The Future is <br/>Wearing You.
          </motion.h2>
          <motion.div variants={{ hidden: { opacity: 0, scale: 0.9 }, visible: { opacity: 1, scale: 1, transition: { duration: 0.6 } } }}>
            <Link href="/pre-order" className="inline-block px-10 py-5 rounded-full text-lg font-bold bg-white text-black hover:scale-105 transition-transform duration-300 shadow-[0_0_40px_rgba(255,255,255,0.2)]">
              Reserve Aura One
            </Link>
          </motion.div>
          <motion.p 
            variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } }} 
            className="mt-8 text-sm" style={{ color: 'var(--color-muted)' }}
          >
            Limited production run. Shipping Q4 2026. <br/>
            $199 deposit required. Fully refundable.
          </motion.p>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="relative py-8 px-6 border-t text-center text-xs font-mono" style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div>© 2026 Aura Dynamics. All rights reserved.</div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Terms</a>
            <a href="#" className="hover:text-white transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
