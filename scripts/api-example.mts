import { demo, review, benchmark, markdown } from 'git-sidecheck';
import { htmlReport } from 'git-sidecheck/node';
const data = demo(),
  result = review(data, { halfLife: 200 });
result.backtest = benchmark(data, 20);
console.log(markdown(result), htmlReport(result).length);
