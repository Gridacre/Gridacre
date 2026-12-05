const chartSeries = {
  '/energy-infrastructure-investing': [
    {
      kind: 'line', title: 'Electricity consumption (PWh)',
      labels: Array.from({ length: 25 }, (_, index) => String(2000 + index)),
      series: [[14.97, 15.2, 15.73, 16.29, 17.09, 17.76, 18.47, 19.36, 19.66, 19.56, 20.94, 21.65, 22.17, 22.81, 23.42, 23.66, 24.29, 25.03, 26.02, 26.37, 26.28, 27.82, 29.17, 29.93, 31.01]],
      colors: ['#95e362'], floor: 10, ceiling: 35, step: 5, dark: true
    },
    {
      kind: 'donut', title: 'Global infrastructure requirements by sector',
      labels: ['Energy', 'Transportation', 'Digital'], series: [[63.2, 28.1, 8.7]],
      colors: ['#10b981', '#818cf8', '#fb923c']
    }
  ],
  '/investing-in-private-markets': [
    {
      kind: 'bars', title: 'Private markets value ($ trillions)', labels: ['2013', '2023', '2033'],
      series: [[2.5, 9.5, 17], [.6, 2.1, 4.5], [.4, 1.4, 3.5], [.5, 2, 4]],
      legends: ['Private Equity', 'Private Credit', 'Real Estate', 'Infrastructure'],
      colors: ['#8b94d8', '#60be92', '#e07a81', '#fb923c'], floor: 0, ceiling: 35, step: 5, dark: true
    },
    {
      kind: 'line', title: 'Public and private companies in the United States',
      labels: ['1996','2000','2004','2008','2012','2016','2020','2024'],
      series: [[8000,7300,6700,5900,5300,5000,4500,4300],[1200,1800,2500,3400,4500,6500,9500,11500]],
      legends: ['Public Companies', 'Private PE-Backed Companies'],
      colors: ['#01362e', '#78c953'], floor: 0, ceiling: 12000, step: 3000
    }
  ]
};

function paintInteractiveChart(canvas, data) {
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.setAttribute('aria-label', data.title);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  let highlighted = -1;

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = Math.min(2, window.devicePixelRatio);
    canvas.width = width * pixelRatio;
    canvas.height = height * pixelRatio;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const ink = data.dark ? '#eaf3e9' : '#20342a';
    context.font = '12px Arial, sans-serif';
    context.fillStyle = ink;

    if (data.kind === 'donut') {
      const radius = Math.min(width * .37, height * .35);
      let angle = -Math.PI / 2;
      for (const [index, value] of data.series[0].entries()) {
        context.beginPath();
        context.strokeStyle = data.colors[index];
        context.lineWidth = radius * .32;
        const end = angle + value / 100 * Math.PI * 2;
        context.arc(width / 2, height * .43, radius, angle + .018, end - .018);
        context.stroke();
        context.fillStyle = ink;
        context.textAlign = 'center';
        context.fillText(data.labels[index], width * (index + .5) / 3, height - 16);
        angle = end;
      }
      return;
    }

    const left = 40;
    const right = width - 12;
    const top = data.legends ? 48 : 12;
    const bottom = height - 32;
    const y = value => bottom - (value - data.floor) / (data.ceiling - data.floor) * (bottom - top);
    const x = index => data.kind === 'bars'
      ? left + (right - left) * (index + .5) / data.labels.length
      : left + (right - left) * index / (data.labels.length - 1);
    for (let tick = data.floor; tick <= data.ceiling; tick += data.step) {
      context.strokeStyle = data.dark ? '#dceedd20' : '#20342a20';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, y(tick));
      context.lineTo(right, y(tick));
      context.stroke();
      context.textAlign = 'right';
      context.fillStyle = ink;
      context.fillText(tick >= 1000 ? tick / 1000 + 'k' : String(tick), left - 6, y(tick) + 4);
    }
    data.labels.forEach((label, index) => {
      if (data.labels.length > 8 && index % 4 !== 0) return;
      context.fillStyle = ink;
      context.textAlign = 'center';
      context.fillText(label, x(index), bottom + 18);
    });
    if (data.kind === 'bars') {
      const bar = (right - left) / data.labels.length * .55;
      data.labels.forEach((_, index) => {
        let base = 0;
        data.series.forEach((values, row) => {
          context.fillStyle = data.colors[row];
          context.fillRect(x(index) - bar / 2, y(base + values[index]), bar, y(base) - y(base + values[index]));
          base += values[index];
        });
      });
    } else {
      data.series.forEach((values, row) => {
        context.strokeStyle = data.colors[row];
        context.fillStyle = data.colors[row];
        context.lineWidth = 2.5;
        context.beginPath();
        values.forEach((value, index) => index ? context.lineTo(x(index), y(value)) : context.moveTo(x(index), y(value)));
        context.stroke();
        for (const [index, value] of values.entries()) {
          context.beginPath();
          context.arc(x(index), y(value), 2.6, 0, Math.PI * 2);
          context.fill();
        }
      });
    }

    data.legends?.forEach((legend, index) => {
      const column = index % 2;
      const line = Math.floor(index / 2);
      const start = width * column / 2 + 7;
      context.fillStyle = data.colors[index];
      context.fillRect(start, 6 + line * 17, 8, 8);
      context.textAlign = 'left';
      context.fillStyle = ink;
      context.fillText(legend, start + 13, 14 + line * 17, width / 2 - 23);
    });
    if (highlighted >= 0) {
      const label = data.labels[highlighted] + ' · ' + data.series.map(row => row[highlighted]).join(' / ');
      const boxWidth = Math.min(width - 14, context.measureText(label).width + 16);
      const boxX = Math.max(7, Math.min(width - boxWidth - 7, x(highlighted) - boxWidth / 2));
      context.fillStyle = '#01362e';
      context.fillRect(boxX, top + 8, boxWidth, 23);
      context.fillStyle = 'white';
      context.textAlign = 'left';
      context.fillText(label, boxX + 8, top + 24, boxWidth - 14);
    }
  }

  new ResizeObserver(draw).observe(canvas);
  if (data.kind !== 'donut') {
    canvas.addEventListener('pointermove', event => {
      const bounds = canvas.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left - 40) / Math.max(1, bounds.width - 52)));
      highlighted = Math.round(fraction * (data.labels.length - 1));
      draw();
    });
    canvas.addEventListener('pointerleave', () => { highlighted = -1; draw(); });
  }
  draw();
}

const path = document.body.dataset.referenceRoute || location.pathname.replace(/\/$/, '');
const configuration = chartSeries[path];
if (configuration) {
  document.querySelectorAll('.reference-body canvas').forEach((canvas, index) => {
    if (configuration[index]) paintInteractiveChart(canvas, configuration[index]);
  });
}
