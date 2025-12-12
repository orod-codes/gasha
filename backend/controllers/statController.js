const Stat = require('../models/Stat');

exports.getStats = async (req, res) => {
  try {
    const { active } = req.query;
    
    let query = {};
    if (active === 'true' || active === undefined) {
      query.isActive = true;
    }
    
    const stats = await Stat.find(query)
      .sort({ order: 1, createdAt: -1 })
      .select('-__v');
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
};

exports.getStat = async (req, res) => {
  try {
    const stat = await Stat.findById(req.params.id);
    
    if (!stat) {
      return res.status(404).json({ message: 'Stat not found' });
    }
    
    res.json(stat);
  } catch (error) {
    console.error('Error fetching stat:', error);
    res.status(500).json({ message: 'Error fetching stat', error: error.message });
  }
};

exports.createStat = async (req, res) => {
  try {
    const { label, value, icon, order, isActive } = req.body;
    
    if (!label || !value || !icon) {
      return res.status(400).json({ message: 'Label, value, and icon are required' });
    }
    
    const stat = new Stat({
      label,
      value,
      icon,
      order: order || 0,
      isActive: isActive !== undefined ? isActive : true,
    });
    
    await stat.save();
    res.status(201).json(stat);
  } catch (error) {
    console.error('Error creating stat:', error);
    res.status(500).json({ message: 'Error creating stat', error: error.message });
  }
};

exports.updateStat = async (req, res) => {
  try {
    const { label, value, icon, order, isActive } = req.body;
    
    const stat = await Stat.findById(req.params.id);
    
    if (!stat) {
      return res.status(404).json({ message: 'Stat not found' });
    }
    
    if (label) stat.label = label;
    if (value) stat.value = value;
    if (icon) stat.icon = icon;
    if (order !== undefined) stat.order = order;
    if (isActive !== undefined) stat.isActive = isActive;
    
    await stat.save();
    res.json(stat);
  } catch (error) {
    console.error('Error updating stat:', error);
    res.status(500).json({ message: 'Error updating stat', error: error.message });
  }
};

exports.deleteStat = async (req, res) => {
  try {
    const stat = await Stat.findById(req.params.id);
    
    if (!stat) {
      return res.status(404).json({ message: 'Stat not found' });
    }
    
    await Stat.findByIdAndDelete(req.params.id);
    res.json({ message: 'Stat deleted successfully' });
  } catch (error) {
    console.error('Error deleting stat:', error);
    res.status(500).json({ message: 'Error deleting stat', error: error.message });
  }
};













