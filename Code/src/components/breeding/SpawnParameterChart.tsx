import { CartesianGrid, ComposedChart, Legend, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSpawnCorrelation } from "../../hooks/useBreeding";
import { spawnChartData } from "../../lib/breeding";

export default function SpawnParameterChart({ projectId }: { projectId: string }) {
  const { data } = useSpawnCorrelation(projectId);
  const points = data ? spawnChartData(data.readings, data.spawns) : [];
  const spawnDays = points.filter((p) => p.spawn);
  return (
    <section className="neu-raised p-4" aria-label="Water parameters around spawns">
      <h2 className="mb-2 font-medium text-[var(--neu-text)]">Water parameters around spawns</h2>
      {!data || data.readings.length === 0 ? (
        <p className="text-sm text-[var(--neu-text-muted)]">No water tests for this tank yet. Log some readings to see them here.</p>
      ) : (
        <div style={{ width: "100%", height: 280 }}>
          <ResponsiveContainer>
            <ComposedChart data={points}>
              <CartesianGrid stroke="var(--neu-text-muted)" strokeOpacity={0.2} />
              <XAxis dataKey="date" tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line yAxisId="left" dataKey="temperature" name="Temp (°C)" stroke="var(--neu-bad)" connectNulls dot={false} />
              <Line yAxisId="right" dataKey="tds" name="TDS" stroke="var(--neu-text-muted)" connectNulls dot={false} />
              <Line yAxisId="left" dataKey="ph" name="pH" stroke="var(--neu-ok)" connectNulls dot={false} />
              {spawnDays.map((p) => <ReferenceLine key={`l${p.date}`} yAxisId="left" x={p.date} stroke="var(--neu-accent-ink)" strokeDasharray="4 3" />)}
              {spawnDays.map((p) => <ReferenceDot key={`d${p.date}`} yAxisId="left" x={p.date} y={p.temperature ?? p.ph ?? 0} r={5} fill="var(--neu-accent-ink)" stroke="none" />)}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
