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
  externals: {
    // Emit real require()s so these load from node_modules at runtime (native addon / WASM glue that
    // can't be bundled). codemirror-lang-typst's WASM is instantiated by hand in spellcheck-typst.
    nodehun: "commonjs nodehun",
    "codemirror-lang-typst": "commonjs codemirror-lang-typst",
  },
  resolve: {
    extensions: [".tsx", ".ts", ".js"],
  },
  output: {
    filename: "index.js",
    path: path.resolve(__dirname, "dist"),
  },
};
