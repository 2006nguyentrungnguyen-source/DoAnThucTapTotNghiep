const env = import.meta.env;

export const config = {
  useMock: String(env.VITE_USE_MOCK ?? 'true') === 'true',
  apiBaseUrl: env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  wsUrl: env.VITE_WS_URL || 'ws://localhost:8080/ws',
  vietqr: {
    bankId: env.VITE_VIETQR_BANK_ID || '970436',
    accountNo: env.VITE_VIETQR_ACCOUNT_NO || '0123456789',
    accountName: env.VITE_VIETQR_ACCOUNT_NAME || 'NHA HANG SMARTMENU',
    template: env.VITE_VIETQR_TEMPLATE || 'compact2',
  },
  restaurantName: 'Nhà hàng SmartMenu',
  restaurantAddress: '123 Lê Lợi, Quận 1, TP.HCM',
  restaurantPhone: '028 3822 0000',
  vatRate: 0.08,
  serviceRate: 0.05,
};
