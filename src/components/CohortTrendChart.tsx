'use client';

import React, { useMemo } from 'react';
import { Chart } from 'react-chartjs-2';
import type { ChartData, ChartOptions } from 'chart.js';
import '@/lib/chart-setup';
import { getChartAnimationDuration } from '@/lib/chart-motion';
import type { CohortPromotionPoint } from '@/lib/cohort-analytics';

interface Props {
  points: CohortPromotionPoint[];
}

type CohortChartType = 'bar' | 'line';

export default function CohortTrendChart({ points }: Props) {
  const data = useMemo<ChartData<CohortChartType, number[], string>>(() => ({
    labels: points.map((point) => String(point.promocion)),
    datasets: [
      {
        type: 'bar',
        label: 'Ingresantes',
        data: points.map((point) => point.ingresantes),
        backgroundColor: '#b9c4d0',
        borderRadius: 4,
        yAxisID: 'yStudents',
      },
      {
        type: 'bar',
        label: 'Egresados',
        data: points.map((point) => point.egresados),
        backgroundColor: '#74323e',
        borderRadius: 4,
        yAxisID: 'yStudents',
      },
      {
        type: 'line',
        label: 'Egreso oportuno',
        data: points.map((point) => point.indicador),
        borderColor: '#c28f2c',
        backgroundColor: '#c28f2c',
        pointBackgroundColor: '#c28f2c',
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 3,
        tension: 0.25,
        yAxisID: 'yRate',
      },
    ],
  }), [points]);

  const options = useMemo<ChartOptions<CohortChartType>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: getChartAnimationDuration(), easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { grid: { display: false }, title: { display: true, text: 'Promoción' } },
      yStudents: {
        type: 'linear',
        position: 'left',
        beginAtZero: true,
        title: { display: true, text: 'Número de estudiantes' },
        ticks: { callback: (value) => Number(value).toLocaleString('es-PE') },
      },
      yRate: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 100,
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Egreso oportuno' },
        ticks: { callback: (value) => `${value}%` },
      },
    },
    plugins: {
      legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle', padding: 16 } },
      tooltip: {
        backgroundColor: '#1d2939',
        titleColor: '#ffffff',
        bodyColor: '#f3f6f9',
        padding: 12,
        callbacks: {
          label: (context) => context.dataset.yAxisID === 'yRate'
            ? `${context.dataset.label}: ${Number(context.parsed.y).toFixed(2)}%`
            : `${context.dataset.label}: ${Number(context.parsed.y).toLocaleString('es-PE')}`,
        },
      },
    },
  }), []);

  return (
    <div className="h-72 sm:h-80" role="img" aria-label="Gráfico de ingresantes, egresados y porcentaje de egreso oportuno por promoción">
      <Chart<CohortChartType, number[], string> type="bar" data={data} options={options} />
    </div>
  );
}
