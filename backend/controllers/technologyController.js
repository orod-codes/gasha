const Technology = require('../models/Technology');

exports.getTechnologies = async (req, res) => {
  try {
    const { active } = req.query;
    
    let query = {};
    if (active === 'true' || active === undefined) {
      query.isActive = true;
    }
    
    const technologies = await Technology.find(query)
      .sort({ order: 1, createdAt: -1 })
      .select('-__v');
    
    res.json(technologies);
  } catch (error) {
    console.error('Error fetching technologies:', error);
    res.status(500).json({ message: 'Error fetching technologies', error: error.message });
  }
};

exports.getTechnology = async (req, res) => {
  try {
    const technology = await Technology.findById(req.params.id);
    
    if (!technology) {
      return res.status(404).json({ message: 'Technology not found' });
    }
    
    res.json(technology);
  } catch (error) {
    console.error('Error fetching technology:', error);
    res.status(500).json({ message: 'Error fetching technology', error: error.message });
  }
};

exports.createTechnology = async (req, res) => {
  try {
    const { name, logo, description, order, isActive } = req.body;
    
    if (!name || !logo || !description) {
      return res.status(400).json({ message: 'Name, logo, and description are required' });
    }
    
    const technology = new Technology({
      name,
      logo,
      description,
      order: order || 0,
      isActive: isActive !== undefined ? isActive : true,
    });
    
    await technology.save();
    res.status(201).json(technology);
  } catch (error) {
    console.error('Error creating technology:', error);
    res.status(500).json({ message: 'Error creating technology', error: error.message });
  }
};

exports.updateTechnology = async (req, res) => {
  try {
    const { name, logo, description, order, isActive } = req.body;
    
    const technology = await Technology.findById(req.params.id);
    
    if (!technology) {
      return res.status(404).json({ message: 'Technology not found' });
    }
    
    if (name) technology.name = name;
    if (logo) technology.logo = logo;
    if (description) technology.description = description;
    if (order !== undefined) technology.order = order;
    if (isActive !== undefined) technology.isActive = isActive;
    
    await technology.save();
    res.json(technology);
  } catch (error) {
    console.error('Error updating technology:', error);
    res.status(500).json({ message: 'Error updating technology', error: error.message });
  }
};

exports.deleteTechnology = async (req, res) => {
  try {
    const technology = await Technology.findById(req.params.id);
    
    if (!technology) {
      return res.status(404).json({ message: 'Technology not found' });
    }
    
    await Technology.findByIdAndDelete(req.params.id);
    res.json({ message: 'Technology deleted successfully' });
  } catch (error) {
    console.error('Error deleting technology:', error);
    res.status(500).json({ message: 'Error deleting technology', error: error.message });
  }
};













