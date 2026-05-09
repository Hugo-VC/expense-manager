import { Injectable } from '@angular/core';
import Chart from 'chart.js/auto';

const CATEGORY_PALETTE = [
  '#2563eb',
  '#ef4444',
  '#22c55e',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#14b8a6',
];

/**
 * Genera PNG (data URL) con Chart.js para informes PDF y Excel.
 * Solo debe usarse en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class ChartImagesService {
  lineChartToDataUrl(
    labels: string[],
    gastos: number[],
    ingresos: number[],
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = 680;
      canvas.height = 300;
      const chart = new Chart(canvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Gastos',
              data: gastos,
              borderColor: '#dc2626',
              backgroundColor: 'rgba(220, 38, 38, 0.08)',
              tension: 0.25,
              fill: false,
              pointRadius: 2,
              borderWidth: 2,
            },
            {
              label: 'Ingresos',
              data: ingresos,
              borderColor: '#16a34a',
              backgroundColor: 'rgba(22, 163, 74, 0.08)',
              tension: 0.25,
              fill: false,
              pointRadius: 2,
              borderWidth: 2,
            },
          ],
        },
        options: {
          devicePixelRatio: 2,
          animation: false,
          responsive: false,
          layout: { padding: { top: 6, right: 8, bottom: 4, left: 4 } },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 14,
                padding: 10,
                font: { size: 11, family: 'Helvetica, Arial, sans-serif' },
              },
            },
          },
          scales: {
            x: {
              ticks: {
                font: { size: 10 },
                maxRotation: 45,
                minRotation: 0,
              },
              grid: { color: 'rgba(0,0,0,0.06)' },
            },
            y: {
              beginAtZero: true,
              ticks: {
                font: { size: 10 },
                callback: (v) => `${v} €`,
              },
              grid: { color: 'rgba(0,0,0,0.06)' },
            },
          },
        },
      });
      chart.update('none');
      requestAnimationFrame(() => {
        try {
          const url = canvas.toDataURL('image/png');
          chart.destroy();
          resolve(url);
        } catch (e) {
          chart.destroy();
          reject(e);
        }
      });
    });
  }

  categoryBarChartToDataUrl(
    labels: string[],
    values: number[],
    title: string,
    barColor: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 280;
      const chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: title,
              data: values,
              backgroundColor: labels.map((_, i) =>
                this.hexToRgba(barColor, 0.75 - (i % 3) * 0.05),
              ),
              borderColor: barColor,
              borderWidth: 1,
              borderRadius: 4,
            },
          ],
        },
        options: {
          devicePixelRatio: 2,
          animation: false,
          responsive: false,
          layout: { padding: { top: 4, right: 6, bottom: 4, left: 4 } },
          indexAxis: 'x',
          plugins: {
            legend: { display: false },
            title: {
              display: true,
              text: title,
              font: { size: 12 },
              padding: { bottom: 8 },
            },
          },
          scales: {
            x: {
              ticks: {
                maxRotation: 40,
                minRotation: 0,
                font: { size: 9 },
                autoSkip: true,
                maxTicksLimit: 14,
              },
              grid: { display: false },
            },
            y: {
              beginAtZero: true,
              ticks: {
                font: { size: 9 },
                callback: (v) => `${v} €`,
              },
              grid: { color: 'rgba(0,0,0,0.06)' },
            },
          },
        },
      });
      chart.update('none');
      requestAnimationFrame(() => {
        try {
          const url = canvas.toDataURL('image/png');
          chart.destroy();
          resolve(url);
        } catch (e) {
          chart.destroy();
          reject(e);
        }
      });
    });
  }

  categoryPieChartToDataUrl(labels: string[], values: number[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = 560;
      canvas.height = 280;
      const bg = labels.map((_, i) => CATEGORY_PALETTE[i % CATEGORY_PALETTE.length]);
      const chart = new Chart(canvas, {
        type: 'pie',
        data: {
          labels,
          datasets: [
            {
              data: values.map((v) => (v > 0 ? v : 0.0001)),
              backgroundColor: bg,
              borderColor: '#fff',
              borderWidth: 1,
            },
          ],
        },
        options: {
          devicePixelRatio: 2,
          animation: false,
          responsive: false,
          layout: { padding: 6 },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                font: { size: 9 },
                boxWidth: 10,
                padding: 6,
                usePointStyle: true,
              },
            },
          },
        },
      });
      chart.update('none');
      requestAnimationFrame(() => {
        try {
          const url = canvas.toDataURL('image/png');
          chart.destroy();
          resolve(url);
        } catch (e) {
          chart.destroy();
          reject(e);
        }
      });
    });
  }

  private hexToRgba(hex: string, alpha: number): string {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
}
