//=============================================================================
// Andrew_FastForwardHint.js
//=============================================================================

/*:
 * @plugindesc v1.08 Shows a "Fast forward" button hint on screen while a text box is open.
 * @author Andrew
 *
 * @param Text
 * @desc Hint text. {Name} draws img/pictures/Name.png (or .jpg/.jpeg/.webp). Everything else is drawn as normal text.
 * @default {Enter}/{A}/{X}: Fast forward
 *
 * @param Text Size
 * @type number
 * @min 0
 * @desc Font size of the hint text. 0 = use the game's default text size.
 * @default 0
 *
 * @param Gap
 * @type number
 * @min 0
 * @desc Space in pixels between the hint and the text box.
 * @default 5
 *
 * @param X Offset
 * @type number
 * @min -9999
 * @desc Extra horizontal shift from screen center (negative = left).
 * @default 0
 *
 * @param Y Offset
 * @type number
 * @min -9999
 * @desc Extra vertical shift added after placement (negative = up).
 * @default 0
 *
 * @param Common Event ID
 * @type common_event
 * @desc The hint is hidden while this common event is running.
 * @default 181
 *
 * @param Switch ID 1
 * @type switch
 * @desc The hint is hidden while this switch is ON. (0 = ignore)
 * @default 596
 *
 * @param Switch ID 2
 * @type switch
 * @desc The hint is hidden while this switch is ON. (0 = ignore)
 * @default 597
 *
 * @param Reopen Grace Frames
 * @type number
 * @min 0
 * @desc Frames to wait before hiding when the text box goes away, so the hint doesn't blink between two back-to-back messages. Only affects the text box condition. 60 frames = 1 second.
 * @default 2
 *
 * @param Option Label
 * @desc Name of the on/off entry added at the bottom of the Options menu.
 * @default Fast Forward Tip
 *
 * @param Use Pictures
 * @type boolean
 * @on Yes
 * @off No
 * @desc Yes: {Name} tokens in the text are drawn as pictures. No: the text is drawn exactly as written.
 * @default true
 *
 * @param Scale Pictures To Text
 * @type boolean
 * @on Yes
 * @off No
 * @desc Yes: pictures are scaled to match the text size. No: pictures are drawn at their native size.
 * @default true
 *
 * @help
 * ============================================================================
 * Andrew_FastForwardHint v1.08
 * ============================================================================
 * Draws a transparent-background hint on screen (no window frame, no fill),
 * by default "{Enter}/{A}/{X}: Fast forward".
 *
 * The hint is shown only when ALL of these are true:
 *   1. A text box (message window) is open.
 *   2. A choice list is not running.
 *   3. The configured common event (default 181) is not running.
 *   4. Both configured switches (default 596 and 597) are OFF.
 *
 * Works on the map and in battle.
 *
 * Placement: the hint is centered horizontally on the screen. If the text box
 * is in the top half of the screen it sits just below the box; otherwise
 * (bottom or middle) it sits just above it. Gap sets the space between them.
 * X Offset / Y Offset nudge the result if needed.
 *
 * ============================================================================
 * Options Menu: Fast Forward Tip
 * ============================================================================
 * Adds a "Fast Forward Tip" ON/OFF entry at the very bottom of the Options
 * menu (ON by default, saved in the player's config). When it is OFF the hint
 * never shows, and this has the highest priority: it overrides FastForwardOn
 * and every other condition. Other plugins can read the setting with
 * ConfigManager.fastForwardTip (true/false).
 *
 * To keep the entry below every other option, load this plugin below any
 * other plugin that adds Options menu entries.
 *
 * ============================================================================
 * Plugin Commands
 * ============================================================================
 *   FastForwardOn
 *     Forces the hint on even when no text box is open (use it to fill gaps,
 *     e.g. before a movement route or a Wait inside a cutscene). It stays
 *     on until FastForwardOff is used. The choice list, common event, and
 *     switch conditions (2-4 above) still hide it.
 *
 *   FastForwardOff
 *     Ends FastForwardOn. The hint goes back to its normal behavior (shown
 *     while a text box is open and the conditions are met).
 *
 *   DisableFastForward
 *     Master override. While disabled, the hint is never drawn, no matter
 *     what else is going on (text box open, FastForwardOn, etc.). It hides
 *     immediately. It also turns the "Fast Forward Tip" Options setting OFF
 *     (and saves the config).
 *
 *   EnableFastForward
 *     Ends DisableFastForward. The hint goes back to its normal behavior
 *     (including any FastForwardOn that is still in effect). If
 *     DisableFastForward was the one that turned the Options setting OFF,
 *     it is turned back ON; if the player had already turned it OFF
 *     themselves, it is left OFF.
 *
 * All commands also work when typed with angle brackets, e.g. <FastForwardOn>.
 * The on/off and disabled states are saved with the game.
 *
 * Back-to-back messages: the message window briefly closes and reopens
 * between two consecutive Show Text commands. The hint stays on when another
 * message is already queued, and otherwise hides as soon as the text box
 * starts closing (after Reopen Grace Frames, default 2, to avoid a blink).
 * The other conditions hide the hint immediately.
 *
 * Common event detection covers common events called from events, reserved
 * common events, and parallel/autorun common events, including ones nested
 * inside other common events.
 *
 * Text Size 0 uses the game's default text size
 * (Window_Base.prototype.standardFontSize).
 *
 * Load order: standalone. Place it below the YEP plugins like the rest of
 * the Andrew_ plugins.
 */

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // Parameters (self-detecting filename)
    //-------------------------------------------------------------------------
    var pluginName = (function() {
        var src = document.currentScript && document.currentScript.src;
        if (!src) return 'Andrew_FastForwardHint';
        var m = /([^\/\\]+?)\.js(?:\?.*)?$/.exec(src);
        return m ? decodeURIComponent(m[1]) : 'Andrew_FastForwardHint';
    })();
    var params = PluginManager.parameters(pluginName);

    function num(name, def) {
        var raw = params[name];
        if (raw === undefined || raw === '') return def;
        var v = Number(raw);
        return isNaN(v) ? def : v;
    }
    function bool(name, def) {
        var raw = params[name];
        if (raw === undefined || raw === '') return def;
        return String(raw).toLowerCase() === 'true';
    }

    var CFG = {
        text: params['Text'] !== undefined ? String(params['Text']) : '{Enter}/{A}/{X}: Fast forward',
        size: num('Text Size', 0),
        gap: num('Gap', 5),
        xOffset: num('X Offset', 0),
        yOffset: num('Y Offset', 0),
        commonEventId: num('Common Event ID', 181),
        switchId1: num('Switch ID 1', 596),
        switchId2: num('Switch ID 2', 597),
        graceFrames: num('Reopen Grace Frames', 2),
        optionLabel: params['Option Label'] ? String(params['Option Label']) : 'Fast Forward Tip',
        usePictures: bool('Use Pictures', true),
        scalePictures: bool('Scale Pictures To Text', true)
    };

    var EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
    var OUTLINE_WIDTH = 4;
    var PAD = 4;
    var PIC_GAP = 2;

    //-------------------------------------------------------------------------
    // Text parsing
    //-------------------------------------------------------------------------
    function parseSegments(text) {
        var out = [];
        if (!text) return out;
        if (!CFG.usePictures) {
            out.push({ type: 'text', value: text });
            return out;
        }
        var re = /\{([^{}]+)\}/g;
        var last = 0;
        var m;
        while ((m = re.exec(text)) !== null) {
            if (m.index > last) out.push({ type: 'text', value: text.slice(last, m.index) });
            out.push({ type: 'pic', value: m[1].trim() });
            last = re.lastIndex;
        }
        if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
        return out;
    }

    var segments = parseSegments(CFG.text);

    //-------------------------------------------------------------------------
    // Picture loading (tries png, jpg, jpeg, webp in order)
    //-------------------------------------------------------------------------
    var pictureCache = {};

    function isBitmapError(bitmap) {
        if (typeof bitmap.isError === 'function') return bitmap.isError();
        return bitmap._loadingState === 'error';
    }

    function tryNextExtension(entry) {
        entry.index++;
        if (entry.index >= EXTENSIONS.length) {
            entry.status = 'fail';
            entry.bitmap = null;
            return;
        }
        entry.bitmap = Bitmap.load('img/pictures/' + encodeURIComponent(entry.name) +
            '.' + EXTENSIONS[entry.index]);
    }

    function requestPicture(name) {
        var entry = pictureCache[name];
        if (entry) return entry;
        entry = pictureCache[name] = { name: name, index: -1, bitmap: null, status: 'loading' };
        tryNextExtension(entry);
        return entry;
    }

    function pollPicture(entry) {
        if (entry.status !== 'loading' || !entry.bitmap) return;
        if (isBitmapError(entry.bitmap)) {
            tryNextExtension(entry);
        } else if (entry.bitmap.isReady()) {
            entry.status = 'ok';
        }
    }

    // Returns true once every picture has either loaded or definitively failed.
    function resolvePictures() {
        var done = true;
        for (var i = 0; i < segments.length; i++) {
            if (segments[i].type !== 'pic') continue;
            var entry = requestPicture(segments[i].value);
            pollPicture(entry);
            if (entry.status === 'loading') done = false;
        }
        return done;
    }

    //-------------------------------------------------------------------------
    // Hint bitmap (built once, shared by every scene)
    //-------------------------------------------------------------------------
    var hintBitmap = null;

    function buildHintBitmap() {
        var size = CFG.size > 0 ? CFG.size : Window_Base.prototype.standardFontSize();
        var face = Window_Base.prototype.standardFontFace();
        var lineH = size + 10;
        var picH = size + 6;

        var measure = new Bitmap(1, 1);
        measure.fontFace = face;
        measure.fontSize = size;

        var parts = [];
        var totalW = 0;
        segments.forEach(function(seg) {
            var part = null;
            if (seg.type === 'pic') {
                var entry = pictureCache[seg.value];
                if (entry && entry.status === 'ok' && entry.bitmap) {
                    var pw = entry.bitmap.width;
                    var ph = entry.bitmap.height;
                    var dw = pw;
                    var dh = ph;
                    if (CFG.scalePictures && ph > 0) {
                        dh = picH;
                        dw = Math.round(pw * picH / ph);
                    }
                    part = { kind: 'pic', bitmap: entry.bitmap, pw: pw, ph: ph,
                             dw: dw, dh: dh, adv: dw + PIC_GAP * 2 };
                } else {
                    // Picture missing: fall back to the plain name
                    part = { kind: 'text', value: seg.value,
                             adv: Math.ceil(measure.measureTextWidth(seg.value)) };
                }
            } else {
                part = { kind: 'text', value: seg.value,
                         adv: Math.ceil(measure.measureTextWidth(seg.value)) };
            }
            parts.push(part);
            totalW += part.adv;
        });

        var bitmap = new Bitmap(Math.max(1, totalW + PAD * 2), lineH + PAD * 2);
        bitmap.fontFace = face;
        bitmap.fontSize = size;
        bitmap.textColor = '#ffffff';
        bitmap.outlineColor = 'rgba(0, 0, 0, 0.8)';
        bitmap.outlineWidth = OUTLINE_WIDTH;

        var x = PAD;
        parts.forEach(function(p) {
            if (p.kind === 'pic') {
                var dy = PAD + Math.round((lineH - p.dh) / 2);
                bitmap.blt(p.bitmap, 0, 0, p.pw, p.ph, x + PIC_GAP, dy, p.dw, p.dh);
            } else {
                bitmap.drawText(p.value, x, PAD, p.adv + OUTLINE_WIDTH, lineH, 'left');
            }
            x += p.adv;
        });
        return bitmap;
    }

    //-------------------------------------------------------------------------
    // Visibility conditions
    //-------------------------------------------------------------------------
    function interpreterRunsList(interpreter, list) {
        while (interpreter) {
            if (interpreter.isRunning() && interpreter._list === list) return true;
            interpreter = interpreter._childInterpreter;
        }
        return false;
    }

    function isCommonEventRunning(id) {
        if (!id || !$dataCommonEvents || !$dataCommonEvents[id]) return false;
        var list = $dataCommonEvents[id].list;
        if ($gameMap) {
            if (interpreterRunsList($gameMap._interpreter, list)) return true;
            var parallels = $gameMap._commonEvents || [];
            for (var i = 0; i < parallels.length; i++) {
                if (interpreterRunsList(parallels[i]._interpreter, list)) return true;
            }
        }
        if ($gameTroop && interpreterRunsList($gameTroop._interpreter, list)) return true;
        return false;
    }

    // Text box is "active" while it is open (not closing), or while a
    // message is queued and about to be shown (covers back-to-back messages).
    function isTextBoxOpen(scene) {
        var mw = scene && scene._messageWindow;
        if (!mw) return false;
        if ($gameMessage.hasText() && !$gameMessage.scrollMode()) return true;
        return mw.openness > 0 && !mw.isClosing();
    }

    function isChoiceListRunning(scene) {
        var mw = scene && scene._messageWindow;
        var cw = mw && mw._choiceWindow;
        return !!cw && (cw.active || cw.openness > 0);
    }

    function isSwitchOn(id) {
        return id > 0 && $gameSwitches.value(id);
    }

    function isForcedOn() {
        return !!($gameSystem && $gameSystem._andrewFastForwardHintForced);
    }

    function isDisabled() {
        return !!($gameSystem && $gameSystem._andrewFastForwardHintDisabled);
    }

    function shouldShowHint(scene, activeOk) {
        if (!ConfigManager.fastForwardTip) return false; // Options setting: top priority
        if (isDisabled()) return false;
        if (!activeOk) return false;
        if (isChoiceListRunning(scene)) return false;
        if (isCommonEventRunning(CFG.commonEventId)) return false;
        if (isSwitchOn(CFG.switchId1) || isSwitchOn(CFG.switchId2)) return false;
        return true;
    }

    //-------------------------------------------------------------------------
    // Sprite_AndrewFastForwardHint
    //-------------------------------------------------------------------------
    function Sprite_AndrewFastForwardHint() {
        this.initialize.apply(this, arguments);
    }

    Sprite_AndrewFastForwardHint.prototype = Object.create(Sprite.prototype);
    Sprite_AndrewFastForwardHint.prototype.constructor = Sprite_AndrewFastForwardHint;

    Sprite_AndrewFastForwardHint.prototype.initialize = function(scene) {
        Sprite.prototype.initialize.call(this);
        this._scene = scene;
        this._graceLeft = 0;
        this.visible = false;
        if (hintBitmap) this.bitmap = hintBitmap;
    };

    Sprite_AndrewFastForwardHint.prototype.update = function() {
        Sprite.prototype.update.call(this);
        if (!hintBitmap && segments.length > 0 && resolvePictures()) {
            hintBitmap = buildHintBitmap();
        }
        if (hintBitmap && this.bitmap !== hintBitmap) this.bitmap = hintBitmap;
        var activeNow = isTextBoxOpen(this._scene) || isForcedOn();
        if (activeNow) {
            this._graceLeft = CFG.graceFrames;
        } else if (this._graceLeft > 0) {
            this._graceLeft--;
        }
        var activeOk = this._graceLeft > 0 || activeNow;
        this.visible = !!this.bitmap && shouldShowHint(this._scene, activeOk);
        if (this.visible) this.updatePlacement();
    };

    Sprite_AndrewFastForwardHint.prototype.updatePlacement = function() {
        var mw = this._scene._messageWindow;
        var inset = PAD + 2; // transparent padding inside the bitmap
        var h = this.bitmap.height;
        // Remember where the text box last was, so moments with no text box
        // on screen (FastForwardOn) keep the hint in the same spot.
        if (this._boxY === undefined) this._boxY = Graphics.boxHeight - mw.height;
        if (mw.openness > 0) this._boxY = mw.y;
        var boxY = this._boxY;
        var boxIsTop = (boxY + mw.height / 2) < (Graphics.boxHeight / 2);
        this.x = Math.round((Graphics.boxWidth - this.bitmap.width) / 2) + CFG.xOffset;
        if (boxIsTop) {
            this.y = Math.round(boxY + mw.height + CFG.gap - inset) + CFG.yOffset;
        } else {
            this.y = Math.round(boxY - CFG.gap - (h - inset)) + CFG.yOffset;
        }
    };

    //-------------------------------------------------------------------------
    // Options menu setting: Fast Forward Tip (ON by default, bottom of list)
    //-------------------------------------------------------------------------
    ConfigManager.fastForwardTip = true;

    var _ConfigManager_makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        var config = _ConfigManager_makeData.call(this);
        config.fastForwardTip = this.fastForwardTip;
        return config;
    };

    var _ConfigManager_applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(config) {
        _ConfigManager_applyData.call(this, config);
        // Missing from older config files => default ON
        this.fastForwardTip = config.fastForwardTip === undefined ? true : !!config.fastForwardTip;
    };

    var _Window_Options_makeCommandList = Window_Options.prototype.makeCommandList;
    Window_Options.prototype.makeCommandList = function() {
        _Window_Options_makeCommandList.call(this);
        this.addCommand(CFG.optionLabel, 'fastForwardTip');
    };

    //-------------------------------------------------------------------------
    // Plugin commands: FastForwardOn/Off, DisableFastForward/EnableFastForward
    //-------------------------------------------------------------------------
    var _Game_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _Game_Interpreter_pluginCommand.call(this, command, args);
        var name = String(command).replace(/^<|>$/g, '').toLowerCase();
        if (name === 'fastforwardon') {
            $gameSystem._andrewFastForwardHintForced = true;
        } else if (name === 'fastforwardoff') {
            $gameSystem._andrewFastForwardHintForced = false;
        } else if (name === 'disablefastforward') {
            $gameSystem._andrewFastForwardHintDisabled = true;
            if (ConfigManager.fastForwardTip) {
                ConfigManager.fastForwardTip = false;
                $gameSystem._andrewFastForwardHintOptionTurnedOff = true;
                ConfigManager.save();
            }
        } else if (name === 'enablefastforward') {
            $gameSystem._andrewFastForwardHintDisabled = false;
            if ($gameSystem._andrewFastForwardHintOptionTurnedOff) {
                $gameSystem._andrewFastForwardHintOptionTurnedOff = false;
                ConfigManager.fastForwardTip = true;
                ConfigManager.save();
            }
        }
    };

    //-------------------------------------------------------------------------
    // Scene hooks (map and battle), added above the window layer
    //-------------------------------------------------------------------------
    Scene_Base.prototype.createAndrewFastForwardHint = function() {
        this._andrewFastForwardHint = new Sprite_AndrewFastForwardHint(this);
        this.addChild(this._andrewFastForwardHint);
    };

    var _Scene_Map_createAllWindows = Scene_Map.prototype.createAllWindows;
    Scene_Map.prototype.createAllWindows = function() {
        _Scene_Map_createAllWindows.call(this);
        this.createAndrewFastForwardHint();
    };

    var _Scene_Battle_createAllWindows = Scene_Battle.prototype.createAllWindows;
    Scene_Battle.prototype.createAllWindows = function() {
        _Scene_Battle_createAllWindows.call(this);
        this.createAndrewFastForwardHint();
    };

})();