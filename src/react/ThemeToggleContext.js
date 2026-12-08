import React from "react";

// Switches the whole site between the default (light) and dark theme. Provided
// by App so the header button and other places (e.g. the share dialog) share
// one state and the same cookie.
const ThemeToggleContext = React.createContext(() => {});

export default ThemeToggleContext;
