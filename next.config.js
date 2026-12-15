const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})
module.exports = withBundleAnalyzer({
  devIndicators: false,
  output: 'export',
  images: { unoptimized: true },
})
