//=============================================================================
// Andrew_EquipPageOverlay.js
//=============================================================================
// v1.00 - Initial release.
// v1.01 - Fixed crash: $gameSystem.mainFontFace is MZ-only; use MV's
//         Window_Base.standardFontFace instead. Default PgDn image is PgDn.png.
// v1.02 - Each row now ends with ":" and the name of the actor whose equip
//         scene opens on that input (row 1 = PgUp/LB = previous actor,
//         row 2 = PgDn/RB = next actor). Respects Andrew_EquipActorLock if it
//         is installed (blocked actors are skipped, matching the real paging).
// v1.03 - Always left-aligned, in fixed columns: both rows start at the same X
//         and the "/", second image and ": Name" line up between rows, no
//         matter how long the actor names are. Removed the Row Alignment param.
// v1.04 - The overlay hides while the player is browsing gear (after pressing OK
//         on Equip) and returns when they back out to the command list. New
//         Hide While Browsing Gear parameter turns this off.
//=============================================================================

/*:
 * @plugindesc v1.04 PgUp/LB and PgDn/RB hint overlay (with target actor names) on the equip scene only.
 * @author Andrew
 *
 * @param ---Placement---
 * @default
 *
 * @param X
 * @parent ---Placement---
 * @type number
 * @min -9999
 * @max 9999
 * @desc X position of the overlay's top-left corner (screen pixels).
 * @default 600
 *
 * @param Y
 * @parent ---Placement---
 * @type number
 * @min -9999
 * @max 9999
 * @desc Y position of the overlay's top-left corner (screen pixels).
 * @default 8
 *
 * @param ---Images---
 * @default
 *
 * @param Image Folder
 * @parent ---Images---
 * @desc Folder (inside the project) the button images are loaded from.
 * @default img/pictures/
 *
 * @param PgUp Image
 * @parent ---Images---
 * @desc File name for the Page Up image (".png" optional).
 * @default PgUp.png
 *
 * @param LB Image
 * @parent ---Images---
 * @desc File name for the LB image (".png" optional).
 * @default LB.png
 *
 * @param PgDn Image
 * @parent ---Images---
 * @desc File name for the Page Down image (".png" optional).
 * @default PgDn.png
 *
 * @param RB Image
 * @parent ---Images---
 * @desc File name for the RB image (".png" optional).
 * @default RB.png
 *
 * @param Image Scale
 * @parent ---Images---
 * @type number
 * @min 1
 * @max 1000
 * @desc Scale of the button images in percent. 100 = original size.
 * @default 100
 *
 * @param ---Layout---
 * @default
 *
 * @param Separator Text
 * @parent ---Layout---
 * @desc Text drawn between the two images in each row.
 * @default /
 *
 * @param Separator Font Size
 * @parent ---Layout---
 * @type number
 * @min 8
 * @max 128
 * @desc Font size of the separator text.
 * @default 28
 *
 * @param Separator Color
 * @parent ---Layout---
 * @desc CSS color of the separator text (e.g. #ffffff).
 * @default #ffffff
 *
 * @param Horizontal Gap
 * @parent ---Layout---
 * @type number
 * @min 0
 * @max 999
 * @desc Pixels between each image and the separator, and before the actor label.
 * @default 6
 *
 * @param Row Spacing
 * @parent ---Layout---
 * @type number
 * @min 0
 * @max 999
 * @desc Pixels between row 1 and row 2.
 * @default 4
 *
 * @param ---Actor Name---
 * @default
 *
 * @param Name Prefix
 * @parent ---Actor Name---
 * @desc Text drawn before the actor's name (a space is added between it and the name).
 * @default :
 *
 * @param Name Font Size
 * @parent ---Actor Name---
 * @type number
 * @min 8
 * @max 128
 * @desc Font size of the prefix and actor name.
 * @default 28
 *
 * @param Name Color
 * @parent ---Actor Name---
 * @desc CSS color of the prefix and actor name (e.g. #ffffff).
 * @default #ffffff
 *
 * @param Name Max Width
 * @parent ---Actor Name---
 * @type number
 * @min 0
 * @max 999
 * @desc Maximum pixel width of the label. Longer text is squeezed to fit. 0 = no limit.
 * @default 0
 *
 * @param ---Behavior---
 * @default
 *
 * @param Hide While Browsing Gear
 * @parent ---Behavior---
 * @type boolean
 * @on Hide
 * @off Always show
 * @desc Hide the overlay while the player is choosing slots/items (after OK on Equip); the back button brings it back.
 * @default true
 *
 * @help
 * ============================================================================
 * Andrew_EquipPageOverlay
 * ============================================================================
 * Adds a small overlay to Scene_Equip (and only Scene_Equip) showing the
 * page-change controls and who they switch to:
 *
 *   Row 1:  [PgUp image]  /  [LB image] : Previous actor's name
 *   Row 2:  [PgDn image]  /  [RB image] : Next actor's name
 *
 * Both rows are left-aligned at X/Y and laid out in fixed columns, so the
 * "/", the second image and the ": Name" labels line up between the rows no
 * matter how long each actor's name is.
 *
 * The overlay is only shown while the command list (Equip / Clear / Finish) is
 * active, since that's the only time the page buttons work. Pressing OK on
 * Equip to browse the actor's gear hides it, and the back button returns it.
 * Turn this off with the Hide While Browsing Gear parameter.
 *
 * PgUp/LB move to the previous party member and PgDn/RB to the next one, so
 * the names follow the party order and wrap around at either end. The names
 * update on their own whenever the actor changes.
 *
 * If Andrew_EquipActorLock.js is installed, actors it blocks are skipped here
 * too, so the name shown is always the actor you will really land on.
 *
 * Images are loaded from the Image Folder parameter (default img/pictures/).
 * The overlay is drawn at scene level, above all windows, so it is never
 * clipped by a window. Position it with the X and Y parameters.
 *
 * Plugin Manager: keep this file below the YEP plugins (and below
 * Andrew_EquipActorLock if you use it). It does not depend on any of them.
 *
 * The plugin file may be renamed freely; it detects its own file name when
 * reading parameters.
 */

var Andrew = Andrew || {};
Andrew.EquipPageOverlay = Andrew.EquipPageOverlay || {};

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // Parameters (self-detecting filename)
    //-------------------------------------------------------------------------
    var scriptSrc = document.currentScript && document.currentScript.src;
    var pluginName = scriptSrc
        ? decodeURIComponent(scriptSrc.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_EquipPageOverlay';
    var raw = PluginManager.parameters(pluginName);

    function num(value, fallback) {
        if (value === undefined || value === null || String(value).trim() === '') return fallback;
        var n = Number(value);
        return isFinite(n) ? n : fallback;
    }
    function str(value, fallback) {
        return (value === undefined || value === null) ? fallback : String(value);
    }
    function imageName(value, fallback) {
        // ImageManager.loadBitmap appends ".png" itself, so strip it if present.
        return str(value, fallback).trim().replace(/\.png$/i, '');
    }
    function folderPath(value) {
        var f = str(value, 'img/pictures/').trim().replace(/\\/g, '/');
        if (f === '') f = 'img/pictures/';
        if (f.charAt(f.length - 1) !== '/') f += '/';
        return f;
    }

    var P = {
        x:          num(raw['X'], 600),
        y:          num(raw['Y'], 8),
        folder:     folderPath(raw['Image Folder']),
        pgUp:       imageName(raw['PgUp Image'], 'PgUp'),
        lb:         imageName(raw['LB Image'], 'LB'),
        pgDn:       imageName(raw['PgDn Image'], 'PgDn'),
        rb:         imageName(raw['RB Image'], 'RB'),
        scale:      Math.max(0.01, num(raw['Image Scale'], 100) / 100),
        sepText:    str(raw['Separator Text'], '/'),
        sepSize:    Math.max(1, num(raw['Separator Font Size'], 28)),
        sepColor:   str(raw['Separator Color'], '#ffffff'),
        gap:        Math.max(0, num(raw['Horizontal Gap'], 6)),
        rowGap:     Math.max(0, num(raw['Row Spacing'], 4)),
        namePrefix: str(raw['Name Prefix'], ':').trim(),
        nameSize:   Math.max(1, num(raw['Name Font Size'], 28)),
        nameColor:  str(raw['Name Color'], '#ffffff'),
        nameMaxW:   Math.max(0, num(raw['Name Max Width'], 0)),
        hideWhileBrowsing: String(raw['Hide While Browsing Gear']).trim().toLowerCase() !== 'false'
    };
    Andrew.EquipPageOverlay.params = P;

    //-------------------------------------------------------------------------
    // Which actor will PgUp/LB (step -1) or PgDn/RB (step +1) switch to?
    //-------------------------------------------------------------------------
    // Mirrors Game_Party.makeMenuActorPrevious/Next (wrap-around through the
    // party order), and skips actors blocked by Andrew_EquipActorLock if that
    // plugin is present, exactly as its paging does.
    function pageTargetActor(step) {
        var members = $gameParty.members();
        var count = members.length;
        if (count === 0) return null;
        var index = members.indexOf($gameParty.menuActor());
        if (index < 0) return null;
        var lock = Andrew.EquipActorLock;
        var hasLock = lock && typeof lock.isAllowed === 'function';
        for (var i = 1; i <= count; i++) {
            var candidate = members[(((index + step * i) % count) + count) % count];
            if (!hasLock || lock.isAllowed(candidate)) return candidate;
        }
        return null;
    }

    //-------------------------------------------------------------------------
    // Sprite_AndrewEquipPageOverlay
    //-------------------------------------------------------------------------
    function Sprite_AndrewEquipPageOverlay() {
        this.initialize.apply(this, arguments);
    }
    Sprite_AndrewEquipPageOverlay.prototype = Object.create(Sprite.prototype);
    Sprite_AndrewEquipPageOverlay.prototype.constructor = Sprite_AndrewEquipPageOverlay;

    Sprite_AndrewEquipPageOverlay.prototype.initialize = function(scene) {
        Sprite.prototype.initialize.call(this);
        this._scene = scene;
        this.x = P.x;
        this.y = P.y;
        this._built = false;
        this._parts = [];       // per row: { a, sep, b, label } sprites
        this._labelNames = null;
        this.visible = this.shouldShow();
        this._bitmaps = [
            [ImageManager.loadBitmap(P.folder, P.pgUp, 0, true),
             ImageManager.loadBitmap(P.folder, P.lb,   0, true)],
            [ImageManager.loadBitmap(P.folder, P.pgDn, 0, true),
             ImageManager.loadBitmap(P.folder, P.rb,   0, true)]
        ];
    };

    // The page buttons only work while the command list (Equip / Clear / Finish)
    // is active. Pressing OK on Equip moves the cursor to the slot/item windows,
    // which deactivates the command window; backing out re-activates it.
    Sprite_AndrewEquipPageOverlay.prototype.shouldShow = function() {
        if (!P.hideWhileBrowsing) return true;
        var commandWindow = this._scene && this._scene._commandWindow;
        return !commandWindow || commandWindow.active;
    };

    Sprite_AndrewEquipPageOverlay.prototype.update = function() {
        Sprite.prototype.update.call(this);
        this.visible = this.shouldShow();
        if (!this._built) {
            this.tryBuild();
        } else {
            this.refreshLabels(false);
        }
    };

    Sprite_AndrewEquipPageOverlay.prototype.bitmapsSettled = function() {
        for (var r = 0; r < this._bitmaps.length; r++) {
            for (var c = 0; c < this._bitmaps[r].length; c++) {
                var b = this._bitmaps[r][c];
                var failed = (typeof b.isError === 'function') && b.isError();
                if (!failed && !b.isReady()) return false;
            }
        }
        return true;
    };

    Sprite_AndrewEquipPageOverlay.prototype.fontFace = function() {
        // MV has no $gameSystem.mainFontFace (that's MZ). Use the same font the
        // windows use, so any plugin that overrides standardFontFace is respected.
        return (typeof Window_Base.prototype.standardFontFace === 'function')
            ? Window_Base.prototype.standardFontFace.call(Window_Base.prototype)
            : 'GameFont';
    };

    // Draws a single line of text onto its own bitmap. maxWidth 0 = no limit.
    Sprite_AndrewEquipPageOverlay.prototype.makeTextBitmap = function(text, fontSize, color, maxWidth) {
        var face = this.fontFace();
        var probe = new Bitmap(1, 1);
        probe.fontFace = face;
        probe.fontSize = fontSize;
        var w = Math.ceil(probe.measureTextWidth(text)) + 8;
        if (maxWidth > 0) w = Math.min(w, maxWidth);
        var h = fontSize + 8;
        var bmp = new Bitmap(Math.max(1, w), h);
        bmp.fontFace = face;
        bmp.fontSize = fontSize;
        bmp.textColor = color;
        bmp.drawText(text, 0, 0, bmp.width, h, 'left');
        return bmp;
    };

    Sprite_AndrewEquipPageOverlay.prototype.tryBuild = function() {
        if (!this.bitmapsSettled()) return;
        this._built = true;

        var sepBitmap = this.makeTextBitmap(P.sepText, P.sepSize, P.sepColor, 0);
        var s = P.scale;

        for (var r = 0; r < this._bitmaps.length; r++) {
            var parts = {
                a:     this.addPiece(this._bitmaps[r][0], s),
                sep:   this.addPiece(sepBitmap, 1),
                b:     this.addPiece(this._bitmaps[r][1], s),
                label: this.addPiece(null, 1)
            };
            this._parts.push(parts);
        }
        this.refreshLabels(true);
    };

    // Creates a child sprite (bitmap may be null for the name label, filled later).
    Sprite_AndrewEquipPageOverlay.prototype.addPiece = function(bitmap, scale) {
        var sprite = new Sprite(bitmap);
        sprite.scale.x = scale;
        sprite.scale.y = scale;
        this.addChild(sprite);
        return sprite;
    };

    // Row 1 = PgUp/LB = previous actor; row 2 = PgDn/RB = next actor.
    Sprite_AndrewEquipPageOverlay.prototype.currentLabelNames = function() {
        var prev = pageTargetActor(-1);
        var next = pageTargetActor(1);
        return [prev ? prev.name() : '', next ? next.name() : ''];
    };

    Sprite_AndrewEquipPageOverlay.prototype.refreshLabels = function(force) {
        var names = this.currentLabelNames();
        if (!force && this._labelNames &&
            this._labelNames[0] === names[0] && this._labelNames[1] === names[1]) {
            return;
        }
        this._labelNames = names;
        for (var r = 0; r < this._parts.length; r++) {
            var label = this._parts[r].label;
            var old = label.bitmap;
            if (names[r] === '') {
                label.bitmap = null;
            } else {
                var text = (P.namePrefix !== '' ? P.namePrefix + ' ' : '') + names[r];
                label.bitmap = this.makeTextBitmap(text, P.nameSize, P.nameColor, P.nameMaxW);
            }
            if (old && typeof old.destroy === 'function') old.destroy();
        }
        this.layout();
    };

    Sprite_AndrewEquipPageOverlay.prototype.layout = function() {
        var s = P.scale;
        var rows = [];
        var colA = 0, colSep = 0, colB = 0;

        // First pass: measure each row and find the widest item per column.
        for (var r = 0; r < this._parts.length; r++) {
            var p = this._parts[r];
            var aw = p.a.bitmap.width * s,   ah = p.a.bitmap.height * s;
            var bw = p.b.bitmap.width * s,   bh = p.b.bitmap.height * s;
            var sw = p.sep.bitmap.width,     sh = p.sep.bitmap.height;
            var lh = p.label.bitmap ? p.label.bitmap.height : 0;
            rows.push({ p: p, ah: ah, bh: bh, sh: sh, lh: lh,
                        h: Math.max(ah, bh, sh, lh) });
            colA   = Math.max(colA, aw);
            colSep = Math.max(colSep, sw);
            colB   = Math.max(colB, bw);
        }

        // Column x positions are shared by every row, so nothing shifts when
        // an actor's name is longer or shorter.
        var xSep   = colA + P.gap;
        var xB     = xSep + colSep + P.gap;
        var xLabel = xB + colB + P.gap;

        // Second pass: place sprites (left-aligned within their column).
        var y = 0;
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            this.place(row.p.a,     0,      y + (row.h - row.ah) / 2);
            this.place(row.p.sep,   xSep,   y + (row.h - row.sh) / 2);
            this.place(row.p.b,     xB,     y + (row.h - row.bh) / 2);
            this.place(row.p.label, xLabel, y + (row.h - row.lh) / 2);
            y += row.h + P.rowGap;
        }
    };

    Sprite_AndrewEquipPageOverlay.prototype.place = function(sprite, x, y) {
        sprite.x = Math.round(x);
        sprite.y = Math.round(y);
    };

    //-------------------------------------------------------------------------
    // Scene_Equip (only scene that receives the overlay)
    //-------------------------------------------------------------------------
    var _Andrew_EPO_Scene_Equip_create = Scene_Equip.prototype.create;
    Scene_Equip.prototype.create = function() {
        _Andrew_EPO_Scene_Equip_create.call(this);
        this.createAndrewPageOverlay();
    };

    Scene_Equip.prototype.createAndrewPageOverlay = function() {
        this._andrewPageOverlay = new Sprite_AndrewEquipPageOverlay(this);
        this.addChild(this._andrewPageOverlay);
    };

})();