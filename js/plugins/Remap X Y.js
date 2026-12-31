/*:
 * @plugindesc v1.00 Gamepad remap: X opens the menu, Y dashes.
 * @author Andrew
 */
(function() {
    'use strict';
    Input.gamepadMapper[2] = 'menu';   // X
    Input.gamepadMapper[3] = 'shift';  // Y (dash)
})();