(function() {
    var _create = Scene_File.prototype.createConfirmWindow;
    Scene_File.prototype.createConfirmWindow = function() {
        _create.call(this);
        this._confirmWindow.deactivate();
    };
})();