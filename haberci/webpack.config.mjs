import CopyWebpackPlugin from 'copy-webpack-plugin';

/** One file with everything in it, so the container needs nothing but Node.js. */
export default {
  target: 'node24',
  entry: './src/index.ts',
  output: { filename: 'index.js', clean: true },
  resolve: { extensions: ['.ts', '.tsx', '.js'] },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        loader: 'swc-loader',
        options: { jsc: { parser: { syntax: 'typescript', tsx: true }, target: 'es2024' } },
      },
    ],
  },
  optimization: { minimize: false },
  plugins: [new CopyWebpackPlugin({ patterns: [{ from: 'assets/*.png' }] })],
};
