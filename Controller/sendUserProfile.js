import { userModel } from "../Model/models.js";

export const sendUserProfile = async ({ userId, callback }) => {
  try {
    const user = await userModel.findOne(
      { chat_id: userId },
      { firstname: 1, lastname: 1, username: 1, email: 1, age: 1 },
    );

    callback({ msg: user, status: "success" });
  } catch (error) {
    callback({ msg: "Unable to retrieve profile details", status: "error" });
    console.error(error);
  }
};
