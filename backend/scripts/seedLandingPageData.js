const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Technology = require('../models/Technology');
const Stat = require('../models/Stat');
const Testimonial = require('../models/Testimonial');
const connectDB = require('../config/database');

dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    // Seed Technologies
    const technologies = [
      { name: 'Gasha Antivirus', logo: '/logos/gasha antivirus.png', description: 'Advanced endpoint protection', order: 1 },
      { name: 'Gasha VPN', logo: '/logos/gasha vpn.png', description: 'Secure network connectivity', order: 2 },
      { name: 'Gasha WAF', logo: '/logos/gasha waf.png', description: 'Web application firewall', order: 3 },
      { name: 'Enyuma IAM', logo: '/logos/Enyuma IAM.png', description: 'Identity & access management', order: 4 },
      { name: 'Biometric', logo: '/logos/Biometric.png', description: 'Biometric authentication', order: 5 },
      { name: 'Code Protection', logo: '/logos/code protection .png', description: 'Application security', order: 6 }
    ];

    for (const tech of technologies) {
      await Technology.findOneAndUpdate(
        { name: tech.name },
        tech,
        { upsert: true, new: true }
      );
    }
    console.log('✓ Technologies seeded');

    // Seed Stats
    const stats = [
      { label: 'Active Deployments', value: '10K+', icon: 'TrendingUp', order: 1 },
      { label: 'Threats Blocked', value: '50M+', icon: 'Shield', order: 2 },
      { label: 'Enterprise Clients', value: '500+', icon: 'Users', order: 3 },
      { label: 'Uptime SLA', value: '99.9%', icon: 'Award', order: 4 }
    ];

    for (const stat of stats) {
      await Stat.findOneAndUpdate(
        { label: stat.label },
        stat,
        { upsert: true, new: true }
      );
    }
    console.log('✓ Stats seeded');

    // Seed Testimonials
    const testimonials = [
      {
        name: 'Government Agency',
        role: 'National Security',
        content: 'Their security solutions have been instrumental in protecting our critical infrastructure. The homegrown technology gives us complete confidence.',
        rating: 5,
        order: 1
      },
      {
        name: 'Enterprise Corporation',
        role: 'IT Director',
        content: 'Outstanding support and robust security. The scalability of their solutions has been perfect for our growing organization.',
        rating: 5,
        order: 2
      },
      {
        name: 'Financial Institution',
        role: 'Security Officer',
        content: 'The comprehensive security suite has significantly improved our threat detection and response capabilities.',
        rating: 5,
        order: 3
      }
    ];

    for (const testimonial of testimonials) {
      await Testimonial.findOneAndUpdate(
        { name: testimonial.name },
        testimonial,
        { upsert: true, new: true }
      );
    }
    console.log('✓ Testimonials seeded');

    console.log('\n✅ All landing page data seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedData();













