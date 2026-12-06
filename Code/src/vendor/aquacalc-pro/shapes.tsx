import {
  Box, Square, Waves, Hexagon, Pentagon, PieChart,
  Circle, Layout, Layers, Grid, Octagon,
} from "lucide-react";
import type { DimKey, Shape } from "./engine";

export const TANK_SHAPE_OPTIONS: { value: Shape; label: string; icon: React.ReactNode }[] = [
  { value: "Rectangle", label: "Rectangle", icon: <Box className="h-4 w-4" /> },
  { value: "Cube", label: "Cube", icon: <Square className="h-4 w-4" /> },
  { value: "Hexagon", label: "Hexagon", icon: <Hexagon className="h-4 w-4" /> },
  { value: "Octagon", label: "Octagon", icon: <Octagon className="h-4 w-4" /> },
  { value: "Flat-Back-Hexagon", label: "Flat Back Hexagon", icon: <Layers className="h-4 w-4" /> },
  { value: "Cylinder", label: "Cylinder", icon: <Circle className="h-4 w-4" /> },
  { value: "Flat-Back-Cylinder", label: "Flat Back Cylinder", icon: <Circle className="h-4 w-4 opacity-70" /> },
  { value: "Corner-Cylinder", label: "Corner Cylinder", icon: <PieChart className="h-4 w-4" /> },
  { value: "Corner-Pentagon", label: "Corner Pentagon", icon: <Pentagon className="h-4 w-4" /> },
  { value: "L-Shaped", label: "L-Shaped", icon: <Layout className="h-4 w-4" /> },
  { value: "Corner-Prism", label: "Corner Prism", icon: <Grid className="h-4 w-4" /> },
  { value: "Bow-Front", label: "Bow Front", icon: <Waves className="h-4 w-4" /> },
];

const Defs = () => (
  <defs>
    <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="currentColor" />
    </marker>
    <marker id="arrowhead-start" markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto-start-reverse">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="currentColor" />
    </marker>
  </defs>
);

export const ShapeDiagram = ({ shape }: { shape: Shape }) => {
  const renderSVG = () => {
    switch (shape) {
      case "Rectangle":
        return (
          <g>
            <rect x="50" y="40" width="100" height="60" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 50 120 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="120" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 120 H 150" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 170 40 V 60" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="170" y="70" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 170 80 V 100" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Cube":
        return (
          <g>
            <path d="M 50 50 H 150 V 150 H 50 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 50 170 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="170" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 170 H 150" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Octagon":
        return (
          <g>
            <path d="M 70 30 H 130 L 170 70 V 130 L 130 170 H 70 L 30 130 V 70 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 70 185 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="185" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 185 H 130" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Hexagon":
        return (
          <g>
            <path d="M 100 30 L 160 65 V 135 L 100 170 L 40 135 V 65 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 110 187 L 135 172.5" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="145" y="167" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="10" fontWeight="bold" transform="rotate(-30, 145, 167)">A</text>
            <path d="M 155 161.5 L 170 152.5" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Flat-Back-Hexagon":
        return (
          <g>
            <path d="M 40 40 H 160 V 75 L 130 125 H 70 L 40 75 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 40 20 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="20" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 20 H 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 70 145 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="145" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 110 145 H 130" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 172.8 82.7 L 160.5 103.3" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="157.8" y="107.7" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="10" fontWeight="bold" transform="rotate(-59, 157.8, 107.7)">C</text>
            <path d="M 155.1 112.1 L 142.8 132.7" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 15 40 V 75" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="15" y="82.5" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">D</text>
            <path d="M 15 90 V 125" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Cylinder":
        return (
          <g>
            <ellipse cx="100" cy="100" rx="70" ry="70" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 30 100 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="100" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 100 H 170" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Flat-Back-Cylinder":
        return (
          <g>
            <path d="M 100 30 A 70 70 0 0 1 100 170 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 100 100 H 130" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="140" y="100" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 150 100 H 170" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Corner-Cylinder":
        return (
          <g>
            <path d="M 30 30 H 170 A 140 140 0 0 1 30 170 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 10 30 V 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="10" y="100" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 10 110 V 170" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Corner-Pentagon":
        return (
          <g>
            <path d="M 30 30 H 170 V 100 L 100 170 H 30 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 30 15 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="15" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 15 H 170" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 185 30 V 60" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="185" y="70" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 185 80 V 100" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Bow-Front":
        return (
          <g>
            <path d="M 40 40 H 160 V 80 Q 100 120 40 80 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 40 20 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="20" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 20 H 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 20 40 V 55" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="20" y="65" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 20 75 V 80" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 100 45 V 60" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="70" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">C</text>
            <path d="M 100 80 V 95" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "Corner-Prism":
        return (
          <g>
            <path d="M 40 40 H 160 L 40 160 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 40 25 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="25" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 25 H 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 25 40 V 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="25" y="100" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 25 110 V 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      case "L-Shaped":
        return (
          <g>
            <path d="M 40 40 H 160 V 80 H 80 V 160 H 40 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M 40 25 H 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="100" y="25" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">A</text>
            <path d="M 110 25 H 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 175 40 V 55" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="175" y="65" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">B</text>
            <path d="M 175 75 V 80" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 40 175 H 55" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="65" y="175" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">C</text>
            <path d="M 75 175 H 80" stroke="currentColor" markerEnd="url(#arrowhead)" />
            <path d="M 25 40 V 90" stroke="currentColor" markerStart="url(#arrowhead-start)" />
            <text x="25" y="100" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="12" fontWeight="bold">D</text>
            <path d="M 25 110 V 160" stroke="currentColor" markerEnd="url(#arrowhead)" />
          </g>
        );
      default:
        return <rect x="60" y="60" width="180" height="130" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4" />;
    }
  };

  return (
    <div className="h-[140px] xl:h-[200px] shrink-0 w-full flex items-center justify-center bg-transparent">
      <svg viewBox="0 0 300 200" className="h-full w-auto">
        <Defs />
        {renderSVG()}
      </svg>
    </div>
  );
};

export const INPUT_FIELDS: Record<Shape, { id: DimKey; label: string; letter: string }[]> = {
  "Rectangle": [
    { id: "length", label: "Length (A)", letter: "A" }, 
    { id: "width", label: "Width (B)", letter: "B" }, 
    { id: "height", label: "Height (C)", letter: "C" },
    { id: "substrate_depth", label: "Substrate depth (D)", letter: "D" }
  ],
  "Cube": [
    { id: "side", label: "Side (A)", letter: "A" },
    { id: "substrate_depth", label: "Substrate depth (B)", letter: "B" }
  ],
  "Hexagon": [
    { id: "side", label: "Side (A)", letter: "A" }, 
    { id: "height", label: "Height (B)", letter: "B" },
    { id: "substrate_depth", label: "Substrate depth (C)", letter: "C" }
  ],
  "Octagon": [
    { id: "side", label: "Side (A)", letter: "A" }, 
    { id: "height", label: "Height (B)", letter: "B" },
    { id: "substrate_depth", label: "Substrate depth (C)", letter: "C" }
  ],
  "Flat-Back-Hexagon": [
    { id: "length", label: "Length (A)", letter: "A" }, 
    { id: "f_pane", label: "Front pane (B)", letter: "B" }, 
    { id: "side", label: "Side (C)", letter: "C" },
    { id: "width", label: "Width (D)", letter: "D" }, 
    { id: "height", label: "Height (E)", letter: "E" },
    { id: "substrate_depth", label: "Substrate depth (F)", letter: "F" }
  ],
  "Cylinder": [
    { id: "radius", label: "Radius (A)", letter: "A" }, 
    { id: "height", label: "Height (B)", letter: "B" },
    { id: "substrate_depth", label: "Substrate depth (C)", letter: "C" }
  ],
  "Flat-Back-Cylinder": [
    { id: "radius", label: "Radius (A)", letter: "A" }, 
    { id: "height", label: "Height (B)", letter: "B" },
    { id: "substrate_depth", label: "Substrate depth (C)", letter: "C" },
    { id: "straight_depth", label: "Straight section (D)", letter: "D" }
  ],
  "Corner-Cylinder": [
    { id: "radius", label: "Radius (A)", letter: "A" }, 
    { id: "height", label: "Height (B)", letter: "B" },
    { id: "substrate_depth", label: "Substrate depth (C)", letter: "C" }
  ],
  "Corner-Pentagon": [
    { id: "l_side", label: "Long side (A)", letter: "A" }, 
    { id: "s_side", label: "Short side (B)", letter: "B" }, 
    { id: "height", label: "Height (C)", letter: "C" },
    { id: "substrate_depth", label: "Substrate depth (D)", letter: "D" }
  ],
  "L-Shaped": [
    { id: "length", label: "Overall length (A)", letter: "A" }, 
    { id: "width", label: "Arm width (B)", letter: "B" }, 
    { id: "length2", label: "Leg width (C)", letter: "C" }, 
    { id: "width2", label: "Overall width (D)", letter: "D" }, 
    { id: "height", label: "Height (E)", letter: "E" },
    { id: "substrate_depth", label: "Substrate depth (F)", letter: "F" }
  ],
  "Corner-Prism": [
    { id: "length", label: "Side 1 (A)", letter: "A" }, 
    { id: "width", label: "Side 2 (B)", letter: "B" }, 
    { id: "height", label: "Height (C)", letter: "C" },
    { id: "substrate_depth", label: "Substrate depth (D)", letter: "D" }
  ],
  "Bow-Front": [
    { id: "length", label: "Length (A)", letter: "A" },
    { id: "e_width", label: "End width (B)", letter: "B" },
    { id: "c_width", label: "Centre width (C)", letter: "C" },
    { id: "height", label: "Height (D)", letter: "D" },
    { id: "substrate_depth", label: "Substrate depth (E)", letter: "E" }
  ],
};
