const path = require("path");

module.exports = {
  entry: "./src/index.ts",
  mode: "production",
  devtool: false,
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: "ts-loader",
        exclude: /node_modules/,
      },
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader"
        }
      },
    ],
  },
  target: "node",
  // Keep the real Node __dirname so spellcheck-typst can find the vendored wasm next to the bundle.
  node: {
    __dirname: false,
    __filename: false,
  },
  externals: {
    // The native addon can't be bundled; emit a real require() that resolves from node_modules at runtime.
    nodehun: "commonjs nodehun",
  },
  resolve: {
    extensions: [".tsx", ".ts", ".js"],
  },
  output: {
    filename: "index.js",
    path: path.resolve(__dirname, "dist"),
  },
};
