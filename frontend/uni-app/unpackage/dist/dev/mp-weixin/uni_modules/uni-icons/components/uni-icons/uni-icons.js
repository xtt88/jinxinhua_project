"use strict";
const common_vendor = require("../../../../common/vendor.js");
const uni_modules_uniIcons_components_uniIcons_uniicons_file_vue = require("./uniicons_file_vue.js");
const getVal = (val = null) => {
  const reg = /^[0-9]*$/g;
  return typeof val === "number" || reg.test(val) ? val + "px" : val;
};
const _sfc_main = common_vendor.defineComponent({
  name: "UniIcons",
  emits: ["click"],
  props: {
    type: {
      type: String,
      default: ""
    },
    color: {
      type: String,
      default: "#333333"
    },
    size: {
      type: [Number, String],
      default: 16
    },
    customPrefix: {
      type: String,
      default: ""
    },
    fontFamily: {
      type: String,
      default: ""
    }
  },
  data() {
    return {
      icons: uni_modules_uniIcons_components_uniIcons_uniicons_file_vue.fontData
    };
  },
  computed: {
    unicode() {
      let code = this.icons.find((v = null) => {
        return v.font_class === this.type;
      });
      if (code) {
        return code.unicode;
      }
      return "";
    },
    iconSize() {
      return getVal(this.size);
    },
    styleObj() {
      if (this.fontFamily !== "") {
        return `color: ${this.color}; font-size: ${this.iconSize}; font-family: ${this.fontFamily};`;
      }
      return `color: ${this.color}; font-size: ${this.iconSize};`;
    }
  },
  methods: {
    _onClick() {
      this.$emit("click");
    }
  }
});
function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  "raw js";
  return {
    a: common_vendor.sei(common_vendor.gei(_ctx, ""), "text"),
    b: common_vendor.s($options.styleObj),
    c: common_vendor.s({
      "--status-bar-height": `${_ctx.u_s_b_h}px`
    }),
    d: common_vendor.n("uniui-" + $props.type),
    e: common_vendor.n($props.customPrefix),
    f: common_vendor.n($props.customPrefix ? $props.type : ""),
    g: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass),
    h: common_vendor.o((...args) => $options._onClick && $options._onClick(...args), "dd")
  };
}
const Component = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["render", _sfc_render]]);
wx.createComponent(Component);
//# sourceMappingURL=../../../../../.sourcemap/mp-weixin/uni_modules/uni-icons/components/uni-icons/uni-icons.js.map
