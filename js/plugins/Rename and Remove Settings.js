//=============================================================================
// Andrew_OptionsMenuTweaks.js
//=============================================================================
// Version 1.04

/*:
 * @plugindesc v1.04 Renames BGM/SE Volume and Always Dash in the Options menu and removes BGS Volume, ME Volume, Command Remember, Battle Camera and Animate(d) Tiles.
 * @author Andrew
 *
 * @param Music Volume Label
 * @text Music Volume Label
 * @desc Text shown in the Options menu in place of "BGM Volume".
 * @default Music Volume
 *
 * @param Effect Volume Label
 * @text Effect Volume Label
 * @desc Text shown in the Options menu in place of "SE Volume".
 * @default Effect Volume
 *
 * @param Autorun Label
 * @text Autorun Label
 * @desc Text shown in the Options menu in place of "Always Dash".
 * @default Autorun
 *
 * @param Hidden Option Symbols
 * @text Hidden Option Symbols
 * @desc Extra options to remove, by internal symbol (comma-separated). bgsVolume, meVolume and commandRemember are always removed.
 * @default battleCamera, animateTiles
 *
 * @param Hidden Option Names
 * @text Hidden Option Names
 * @desc Fallback: also remove options with these displayed names (comma-separated, not case-sensitive, text codes ignored).
 * @default Battle Camera, Animated Tiles
 *
 * @help
 * ============================================================================
 * Andrew_OptionsMenuTweaks
 * ============================================================================
 * Changes the Options menu as follows:
 *
 *   - "BGM Volume"    is renamed to "Music Volume"
 *   - "SE Volume"     is renamed to "Effect Volume"
 *   - "Always Dash"   is renamed to "Autorun"  (symbol: alwaysDash)
 *   - "BGS Volume"    is removed   (symbol: bgsVolume)
 *   - "ME Volume"     is removed   (symbol: meVolume)
 *   - "Command Remember" is removed (symbol: commandRemember)
 *   - "Battle Camera" is removed   (symbol: battleCamera,
 *                                   added by YEP_X_ActSeqPack3)
 *   - "Animated Tiles" is removed  (symbol: animateTiles,
 *                                   added by YEP_AnimateTilesOption)
 *
 * Options are removed as they are being added to the menu
 * (Window_Options.prototype.addCommand), matched by their internal symbol.
 * That does not depend on what the option is displayed as, on text codes
 * such as \i[302] in its name, or on whether YEP_OptionsCore builds the list.
 * The displayed-name list is only a fallback for options whose symbol you
 * don't know.
 *
 * When an option is renamed, any leading \i[n] icon code in its original name
 * is kept.
 *
 * Load order: this plugin can go anywhere, but below the plugins that add
 * Options entries is the safest.
 *
 * Note: removed options still exist internally and keep their current or
 * default value, they just can't be changed from the menu. Values already
 * saved in a player's config file stay as saved. Use each plugin's own
 * "Default Setting" parameter to control what the hidden value starts as
 * (YEP_AnimateTilesOption's "auto" means ON in NW.js, OFF in a browser).
 *
 * No plugin commands.
 */

(function() {
    'use strict';

    // Self-detect filename so PluginManager.parameters() always matches.
    var src = (document.currentScript && document.currentScript.src) || '';
    var fileName = decodeURIComponent(src.split('/').pop() || '').replace(/\.js$/i, '');
    if (!fileName) fileName = 'Andrew_OptionsMenuTweaks';

    var params = PluginManager.parameters(fileName);

    function parseList(text) {
        return String(text).split(',')
            .map(function(s) { return s.trim(); })
            .filter(function(s) { return s.length > 0; });
    }

    // Strip text codes (\i[302], \C[2], \{ ...) and normalise for comparing.
    function plainName(name) {
        return String(name)
            .replace(/\\+[A-Za-z]+\[\d*\]/g, '')
            .replace(/\\+[{}.|!><^$]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    // Leading icon codes such as "\i[302]" are kept when renaming.
    function leadingIcons(name) {
        var m = String(name).match(/^(?:\s*\\+[iI]\[\d+\])+\s*/);
        return m ? m[0] : '';
    }

    var musicLabel  = String(params['Music Volume Label']  || 'Music Volume');
    var effectLabel = String(params['Effect Volume Label'] || 'Effect Volume');
    var autorunLabel = String(params['Autorun Label'] || 'Autorun');

    var symParam  = params['Hidden Option Symbols'];
    var nameParam = params['Hidden Option Names'];
    if (symParam === undefined)  symParam  = 'battleCamera, animateTiles';
    if (nameParam === undefined) nameParam = 'Battle Camera, Animated Tiles';

    var hiddenSymbols = ['bgsVolume', 'meVolume', 'commandRemember'].concat(parseList(symParam));
    var hiddenNames = parseList(nameParam).map(plainName);

    function isHidden(name, symbol) {
        if (hiddenSymbols.indexOf(symbol) >= 0) return true;
        return hiddenNames.indexOf(plainName(name)) >= 0;
    }

    var _Window_Options_addCommand = Window_Options.prototype.addCommand;
    Window_Options.prototype.addCommand = function(name, symbol, enabled, ext) {
        if (isHidden(name, symbol)) return;
        if (symbol === 'bgmVolume') {
            name = leadingIcons(name) + musicLabel;
        } else if (symbol === 'seVolume') {
            name = leadingIcons(name) + effectLabel;
        } else if (symbol === 'alwaysDash') {
            name = leadingIcons(name) + autorunLabel;
        }
        _Window_Options_addCommand.call(this, name, symbol, enabled, ext);
    };
})();