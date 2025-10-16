const Activity = require("../models/Activity");
const User = require("../models/User");

// 🔹 Get all pending activities (for admin review)
const getPendingActivities = async (req, res) => {
  try {
    const activities = await Activity.find({ status: "pending" })
      .sort({ createdAt: -1 })
      .populate("submittedBy", "name email"); // Populate user info

    const formattedActivities = activities.map(activity => ({
      id: activity._id,
      title: activity.title,
      description: activity.description,
      category: activity.category,
      quantity: activity.quantity,
      unit: activity.unit,
      carbonImpact: activity.carbonImpact,
      submittedBy: {
        name: activity.submittedBy?.name || "Unknown",
        email: activity.submittedBy?.email || "Unknown"
      },
      videoFile: activity.videoFile,
      videoFileName: activity.videoFileName,
      videoFileType: activity.videoFileType,
      status: activity.status,
      createdAt: activity.createdAt,
    }));

    res.json({ activities: formattedActivities });
  } catch (error) {
    console.error("Error fetching pending activities:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 🔹 Get all activities (for admin overview, with pagination and optional status filter)
const getAllActivities = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = status && status !== "all" ? { status } : {};

    const activities = await Activity.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate("submittedBy", "name email");

    const total = await Activity.countDocuments(filter);

    const formattedActivities = activities.map(activity => ({
      id: activity._id,
      title: activity.title,
      description: activity.description,
      category: activity.category,
      quantity: activity.quantity,
      unit: activity.unit,
      carbonImpact: activity.carbonImpact,
      submittedBy: {
        name: activity.submittedBy?.name || "Unknown",
        email: activity.submittedBy?.email || "Unknown"
      },
      videoFile: activity.videoFile,
      videoFileName: activity.videoFileName,
      videoFileType: activity.videoFileType,
      status: activity.status,
      reviewedBy: activity.reviewedBy,
      reviewedAt: activity.reviewedAt,
      createdAt: activity.createdAt,
    }));

    res.json({
      activities: formattedActivities,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("Error fetching activities:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 🔹 Review an activity (approve/reject)
const reviewActivity = async (req, res) => {
  try {
    const { activityId } = req.params;
    const { action } = req.body; // "approve" or "reject"
    const adminEmail = req.user?.email;

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid action. Use 'approve' or 'reject'" });
    }

    const activity = await Activity.findById(activityId);
    if (!activity) {
      return res.status(404).json({ message: "Activity not found" });
    }

    if (activity.status !== "pending") {
      return res.status(400).json({ message: "Activity has already been reviewed" });
    }

    activity.status = action === "approve" ? "approved" : "rejected";
    activity.reviewedBy = adminEmail;
    activity.reviewedAt = new Date();
    await activity.save();

    // If approved, update user stats
    if (action === "approve") {
      const user = await User.findOne({ email: activity.submittedBy });
      if (user) {
        user.totalCarbonSaved += activity.carbonImpact;
        user.totalActivities += 1;
        user.points += 10;
        await user.save();
      }
    }

    res.json({
      message: `Activity ${action}d successfully`,
      activity: {
        id: activity._id,
        status: activity.status,
        carbonImpact: activity.carbonImpact,
        reviewedBy: activity.reviewedBy,
        reviewedAt: activity.reviewedAt,
      },
    });
  } catch (error) {
    console.error("Error reviewing activity:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 🔹 Get admin dashboard stats
const getAdminStats = async (req, res) => {
  try {
    const totalActivities = await Activity.countDocuments();
    const pendingActivities = await Activity.countDocuments({ status: "pending" });
    const approvedActivities = await Activity.countDocuments({ status: "approved" });
    const rejectedActivities = await Activity.countDocuments({ status: "rejected" });

    const totalUsers = await User.countDocuments({ role: "user" });

    const approvedActivitiesData = await Activity.find({ status: "approved" });
    const totalCO2Saved = approvedActivitiesData.reduce((sum, a) => sum + a.carbonImpact, 0);
    const totalPointsAwarded = approvedActivities * 10;

    res.json({
      stats: {
        totalActivities,
        pendingActivities,
        approvedActivities,
        rejectedActivities,
        totalUsers,
        totalCO2Saved: Math.round(totalCO2Saved * 100) / 100,
        totalPointsAwarded,
      }
    });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 🔹 Get leaderboard data
const getLeaderboard = async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select("name email totalCarbonSaved totalActivities points")
      .sort({ totalCarbonSaved: -1 })
      .limit(10);

    const leaderboard = users.map((user, index) => ({
      rank: index + 1,
      name: user.name,
      email: user.email,
      totalCarbonSaved: user.totalCarbonSaved,
      totalActivities: user.totalActivities,
      points: user.points,
    }));

    res.json({ leaderboard });
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getPendingActivities,
  getAllActivities,
  reviewActivity,
  getAdminStats,
  getLeaderboard,
};
