/**
 * Ant Design theme mapped from frontend/react/DESIGN.md tokens.
 */
export const antdTheme = {
  token: {
    colorPrimary: '#005bd3',
    colorBgLayout: '#fbf9f8',
    colorBgContainer: '#ffffff',
    colorText: '#1b1c1c',
    colorTextSecondary: '#424654',
    colorTextTertiary: '#737785',
    colorBorder: '#c2c6d6',
    colorError: '#ba1a1a',
    borderRadius: 8,
    borderRadiusSM: 4,
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: 14,
    controlHeight: 40,
  },
  components: {
    Button: {
      primaryColor: '#ffffff',
      colorPrimary: '#005bd3',
      colorPrimaryHover: '#0045a3',
      borderRadius: 8,
      controlHeight: 40,
      fontWeight: 600,
    },
    Input: {
      borderRadius: 8,
      controlHeight: 40,
      colorBorder: '#c2c6d6',
      activeBorderColor: '#005bd3',
      hoverBorderColor: '#0058cc',
    },
    Checkbox: {
      borderRadiusSM: 4,
      colorPrimary: '#005bd3',
    },
    Form: {
      labelColor: '#424654',
      labelFontSize: 12,
      itemMarginBottom: 16,
    },
  },
}
