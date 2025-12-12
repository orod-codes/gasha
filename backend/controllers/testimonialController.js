const Testimonial = require('../models/Testimonial');

// @desc    Get all active testimonials (public)
// @route   GET /api/testimonials
// @access  Public
exports.getTestimonials = async (req, res) => {
  try {
    const { active } = req.query;
    
    let query = {};
    if (active === 'true' || active === undefined) {
      query.isActive = true;
    }
    
    const testimonials = await Testimonial.find(query)
      .sort({ order: 1, createdAt: -1 })
      .select('-__v');
    
    res.json(testimonials);
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    res.status(500).json({ message: 'Error fetching testimonials', error: error.message });
  }
};

// @desc    Get single testimonial
// @route   GET /api/testimonials/:id
// @access  Public
exports.getTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    
    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }
    
    res.json(testimonial);
  } catch (error) {
    console.error('Error fetching testimonial:', error);
    res.status(500).json({ message: 'Error fetching testimonial', error: error.message });
  }
};

// @desc    Create testimonial
// @route   POST /api/testimonials
// @access  Private/Super Admin
exports.createTestimonial = async (req, res) => {
  try {
    const { name, role, content, rating, isActive, order, imageUrl } = req.body;
    
    if (!name || !role || !content) {
      return res.status(400).json({ message: 'Name, role, and content are required' });
    }
    
    const testimonial = new Testimonial({
      name,
      role,
      content,
      rating: rating || 5,
      isActive: isActive !== undefined ? isActive : true,
      order: order || 0,
      imageUrl: imageUrl || '',
    });
    
    await testimonial.save();
    res.status(201).json(testimonial);
  } catch (error) {
    console.error('Error creating testimonial:', error);
    res.status(500).json({ message: 'Error creating testimonial', error: error.message });
  }
};

// @desc    Update testimonial
// @route   PUT /api/testimonials/:id
// @access  Private/Super Admin
exports.updateTestimonial = async (req, res) => {
  try {
    const { name, role, content, rating, isActive, order, imageUrl } = req.body;
    
    const testimonial = await Testimonial.findById(req.params.id);
    
    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }
    
    if (name) testimonial.name = name;
    if (role) testimonial.role = role;
    if (content) testimonial.content = content;
    if (rating !== undefined) testimonial.rating = rating;
    if (isActive !== undefined) testimonial.isActive = isActive;
    if (order !== undefined) testimonial.order = order;
    if (imageUrl !== undefined) testimonial.imageUrl = imageUrl;
    
    await testimonial.save();
    res.json(testimonial);
  } catch (error) {
    console.error('Error updating testimonial:', error);
    res.status(500).json({ message: 'Error updating testimonial', error: error.message });
  }
};

// @desc    Delete testimonial
// @route   DELETE /api/testimonials/:id
// @access  Private/Super Admin
exports.deleteTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    
    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }
    
    await Testimonial.findByIdAndDelete(req.params.id);
    res.json({ message: 'Testimonial deleted successfully' });
  } catch (error) {
    console.error('Error deleting testimonial:', error);
    res.status(500).json({ message: 'Error deleting testimonial', error: error.message });
  }
};



