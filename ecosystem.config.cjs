module.exports = {
  apps: [
    {
      name: 'photoez-cloud',
      script: 'dist/cloud/server.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        CLOUD_MODE: 'true',
        PORT: 4000,
      },
    },
  ],
};
