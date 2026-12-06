import React, { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceArea,
} from 'recharts';
import { filterByRange, ReadingRange } from '../lib/readingRange';
import { rangeFor, type RangeParam } from '../lib/waterRanges';
import { Button } from './ui/button';
import { useUnits } from '../hooks/useUnits';
import { tempToDisplay, hardnessToDisplay, hardnessLabel } from '../lib/units';

export interface ChartRow {
  date_iso: string;
  ammonia?: number | null;
  nitrite?: number | null;
  nitrate?: number | null;
  ph?: number | null;
  temperature?: number | null;
  gh?: number | null;
  kh?: number | null;
  tds?: number | null;
  phosphate?: number | null;
  chlorine?: number | null;
  conductivity?: number | null;
  co2?: number | null;
  iron?: number | null;
  calcium?: number | null;
  magnesium?: number | null;
  copper?: number | null;
  oxygen?: number | null;
  salinity?: number | null;
  iodine?: number | null;
}

export function sortOldestFirst<T extends { date_iso: string }>(rows: T[]): T[] {
  return rows.slice().sort((a, b) => new Date(a.date_iso).getTime() - new Date(b.date_iso).getTime());
}

type ChartParameter =
  | 'ammonia'
  | 'nitrite'
  | 'nitrate'
  | 'ph'
  | 'temperature'
  | 'gh'
  | 'kh'
  | 'tds'
  | 'phosphate'
  | 'chlorine'
  | 'conductivity'
  | 'co2'
  | 'iron'
  | 'calcium'
  | 'magnesium'
  | 'copper'
  | 'oxygen'
  | 'salinity'
  | 'iodine';

interface ParameterChartProps {
  data: ChartRow[];
  parameter: ChartParameter;
  now?: Date;
  color?: string;
  range?: ReadingRange;
  height?: number;
}

const RANGES: ReadingRange[] = ['all', 'week', 'month'];

const ParameterChart: React.FC<ParameterChartProps> = ({
  data,
  parameter,
  now,
  color = "var(--neu-accent-ink)",
  range: rangeProp,
  height,
}) => {
  const [internalRange, setInternalRange] = useState<ReadingRange>('all');
  const hasExternalRange = rangeProp != null;
  const range = rangeProp ?? internalRange;
  const nowRef = now ?? new Date();

  const windowed = filterByRange(data, range, nowRef);
  const { temp, hardness } = useUnits();
  const shown = (v: number | null | undefined): number | null => {
    if (v == null) return null;
    if (parameter === 'temperature') return Math.round(tempToDisplay(v, temp) * 10) / 10;
    if (parameter === 'gh' || parameter === 'kh') return Math.round(hardnessToDisplay(v, hardness) * 10) / 10;
    return v;
  };
  const chartData = sortOldestFirst(windowed).map(reading => ({
    date: reading.date_iso,
    [parameter]: shown(reading[parameter]),
  }));

  const safe = rangeFor(parameter as RangeParam);
  const safeMin = safe ? (parameter === 'gh' || parameter === 'kh' ? hardnessToDisplay(safe.safeMin, hardness) : safe.safeMin) : undefined;
  const safeMax = safe ? (parameter === 'gh' || parameter === 'kh' ? hardnessToDisplay(safe.safeMax, hardness) : safe.safeMax) : undefined;

  const parameterLabels: Record<string, string> = {
    ammonia: 'Ammonia (ppm)',
    nitrite: 'Nitrite (ppm)',
    nitrate: 'Nitrate (ppm)',
    ph: 'pH',
    temperature: temp === 'F' ? 'Temperature (°F)' : 'Temperature (°C)',
    gh: `GH (${hardnessLabel(hardness, "gh")})`,
    kh: `KH (${hardnessLabel(hardness, "kh")})`,
    tds: 'Total Dissolved Solids (TDS)',
    phosphate: 'Phosphate (ppm)',
    chlorine: 'Chlorine (ppm)',
    conductivity: 'Conductivity (µS/cm)',
    co2: 'CO₂ (ppm)',
    iron: 'Iron (ppm)',
    calcium: 'Calcium (ppm)',
    magnesium: 'Magnesium (ppm)',
    copper: 'Copper (ppm)',
    oxygen: 'Oxygen (mg/l)',
    salinity: 'Salinity (ppt)',
    iodine: 'Iodine (ppm)',
  };

  const parameterLabel = parameterLabels[parameter] || parameter;

  return (
    <div className="neu-pressed rounded-[28px] p-4 w-full">
      {!hasExternalRange && (
        <div className="flex items-center justify-end gap-2 mb-3">
          {RANGES.map(r => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={range === r}
              onClick={() => setInternalRange(r)}
              className="capitalize"
            >
              {r}
            </Button>
          ))}
        </div>
      )}
      <div
        className={height != null ? "w-full" : "w-full h-[220px] md:h-80"}
        style={height != null ? { height } : undefined}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{
              top: 5,
              right: 30,
              left: 20,
              bottom: 5,
            }}
          >
            <CartesianGrid stroke="var(--neu-shadow)" strokeDasharray="3 3" />
            <XAxis 
              dataKey="date" 
              tick={{ fontSize: 12, fill: 'var(--neu-text-muted)' }}
              angle={-45}
              textAnchor="end"
              height={60}
            />
            <YAxis 
              tick={{ fill: 'var(--neu-text-muted)' }}
              label={{ 
                value: parameterLabel, 
                angle: -90, 
                position: 'insideLeft' 
              }} 
            />
            <Tooltip 
              formatter={(value) => [value, parameterLabel]}
              labelFormatter={(label) => `Date: ${label}`}
            />
            {!hasExternalRange && <Legend />}
            {safeMin != null && safeMax != null && (
              <ReferenceArea
                y1={safeMin}
                y2={safeMax}
                fill="var(--neu-ok)"
                fillOpacity={0.15}
                ifOverflow="extendDomain"
              />
            )}
            <Line
              type="monotone"
              dataKey={parameter}
              stroke={color}
              activeDot={{ r: 8, fill: color }}
              strokeWidth={2.5}
              name={parameterLabel}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ParameterChart;