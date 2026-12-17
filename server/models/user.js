const mongoose = require('mongoose')
const { type, userInfo } = require('os')
const userSchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email:
    {
        type: String,
        required: true,
        unique: true,
    },

    phone: {
        type: String,
        required: true,
        unique: true,

    },
    password: {
        type: String,
        required: true,

    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user',
    }


})
userSchema.virtual('id').get(function () {
    return this._id.toHexString();
})

userSchema.set("toJSON", {
    virtuals: true,
})

exports.User = mongoose.model("user", userSchema);
exports.userSchema = userSchema;