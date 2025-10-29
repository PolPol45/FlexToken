"use strict";
/*
 * ATTENTION: An "eval-source-map" devtool has been used.
 * This devtool is neither made for production nor for readable output files.
 * It uses "eval()" calls to create a separate source file with attached SourceMaps in the browser devtools.
 * If you are trying to read the output file, select a different devtool (https://webpack.js.org/configuration/devtool/)
 * or disable the default devtool with "devtool: false".
 * If you are looking for production-ready output files, see mode: "production" (https://webpack.js.org/configuration/mode/).
 */
exports.id = "_ssr_lib_stubs_asyncStorage_ts";
exports.ids = ["_ssr_lib_stubs_asyncStorage_ts"];
exports.modules = {

/***/ "(ssr)/./lib/stubs/asyncStorage.ts":
/*!***********************************!*\
  !*** ./lib/stubs/asyncStorage.ts ***!
  \***********************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

eval("__webpack_require__.r(__webpack_exports__);\n/* harmony export */ __webpack_require__.d(__webpack_exports__, {\n/* harmony export */   \"default\": () => (__WEBPACK_DEFAULT_EXPORT__)\n/* harmony export */ });\nconst memoryStore = new Map();\nconst AsyncStorage = {\n    getItem: async (key)=>{\n        return memoryStore.has(key) ? memoryStore.get(key) : null;\n    },\n    setItem: async (key, value)=>{\n        memoryStore.set(key, value);\n    },\n    removeItem: async (key)=>{\n        memoryStore.delete(key);\n    },\n    clear: async ()=>{\n        memoryStore.clear();\n    }\n};\n/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (AsyncStorage);\n//# sourceURL=[module]\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiKHNzcikvLi9saWIvc3R1YnMvYXN5bmNTdG9yYWdlLnRzIiwibWFwcGluZ3MiOiI7Ozs7QUFBQSxNQUFNQSxjQUFjLElBQUlDO0FBRXhCLE1BQU1DLGVBQWU7SUFDbkJDLFNBQVMsT0FBT0M7UUFDZCxPQUFPSixZQUFZSyxHQUFHLENBQUNELE9BQVFKLFlBQVlNLEdBQUcsQ0FBQ0YsT0FBeUI7SUFDMUU7SUFDQUcsU0FBUyxPQUFPSCxLQUFhSTtRQUMzQlIsWUFBWVMsR0FBRyxDQUFDTCxLQUFLSTtJQUN2QjtJQUNBRSxZQUFZLE9BQU9OO1FBQ2pCSixZQUFZVyxNQUFNLENBQUNQO0lBQ3JCO0lBQ0FRLE9BQU87UUFDTFosWUFBWVksS0FBSztJQUNuQjtBQUNGO0FBRUEsaUVBQWVWLFlBQVlBLEVBQUMiLCJzb3VyY2VzIjpbIndlYnBhY2s6Ly9hc2lhZmxleC1mcm9udGVuZC8uL2xpYi9zdHVicy9hc3luY1N0b3JhZ2UudHM/MGI4ZiJdLCJzb3VyY2VzQ29udGVudCI6WyJjb25zdCBtZW1vcnlTdG9yZSA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmcgfCBudWxsPigpO1xuXG5jb25zdCBBc3luY1N0b3JhZ2UgPSB7XG4gIGdldEl0ZW06IGFzeW5jIChrZXk6IHN0cmluZykgPT4ge1xuICAgIHJldHVybiBtZW1vcnlTdG9yZS5oYXMoa2V5KSA/IChtZW1vcnlTdG9yZS5nZXQoa2V5KSBhcyBzdHJpbmcgfCBudWxsKSA6IG51bGw7XG4gIH0sXG4gIHNldEl0ZW06IGFzeW5jIChrZXk6IHN0cmluZywgdmFsdWU6IHN0cmluZykgPT4ge1xuICAgIG1lbW9yeVN0b3JlLnNldChrZXksIHZhbHVlKTtcbiAgfSxcbiAgcmVtb3ZlSXRlbTogYXN5bmMgKGtleTogc3RyaW5nKSA9PiB7XG4gICAgbWVtb3J5U3RvcmUuZGVsZXRlKGtleSk7XG4gIH0sXG4gIGNsZWFyOiBhc3luYyAoKSA9PiB7XG4gICAgbWVtb3J5U3RvcmUuY2xlYXIoKTtcbiAgfVxufTtcblxuZXhwb3J0IGRlZmF1bHQgQXN5bmNTdG9yYWdlO1xuIl0sIm5hbWVzIjpbIm1lbW9yeVN0b3JlIiwiTWFwIiwiQXN5bmNTdG9yYWdlIiwiZ2V0SXRlbSIsImtleSIsImhhcyIsImdldCIsInNldEl0ZW0iLCJ2YWx1ZSIsInNldCIsInJlbW92ZUl0ZW0iLCJkZWxldGUiLCJjbGVhciJdLCJzb3VyY2VSb290IjoiIn0=\n//# sourceURL=webpack-internal:///(ssr)/./lib/stubs/asyncStorage.ts\n");

/***/ })

};
;