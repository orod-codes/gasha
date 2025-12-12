import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Product } from '@/types';
import { ProductCard } from '@/components/cards/ProductCard';
import { RequestModal } from '@/components/modals/RequestModal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Search, 
  Filter, 
  ArrowRight, 
  ShoppingCart, 
  Loader2, 
  Shield, 
  CheckCircle2,
  Users,
  Award,
  TrendingUp,
  BarChart3,
  Mail,
  Phone,
  MapPin,
  Facebook,
  Twitter,
  Linkedin,
  Github,
  Star,
  Clock,
  Database,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { productsAPI, testimonialsAPI, technologiesAPI, statsAPI } from '@/lib/api';

// Icon mapping for stats
const iconMap: Record<string, any> = {
  TrendingUp,
  Shield,
  Users,
  Award,
};

const categories = ['All', 'Documentation', 'Software', 'Documents', 'Templates'];

const stats = [
  { label: 'Active Deployments', value: '10K+', icon: TrendingUp },
  { label: 'Threats Blocked', value: '50M+', icon: Shield },
  { label: 'Enterprise Clients', value: '500+', icon: Users },
  { label: 'Uptime SLA', value: '99.9%', icon: Award }
];

const technologies = [
  { name: 'Gasha Antivirus', logo: '/logos/gasha antivirus.png', description: 'Advanced endpoint protection' },
  { name: 'Gasha VPN', logo: '/logos/gasha vpn.png', description: 'Secure network connectivity' },
  { name: 'Gasha WAF', logo: '/logos/gasha waf.png', description: 'Web application firewall' },
  { name: 'Enyuma IAM', logo: '/logos/Enyuma IAM.png', description: 'Identity & access management' },
  { name: 'Biometric', logo: '/logos/Biometric.png', description: 'Biometric authentication' },
  { name: 'Code Protection', logo: '/logos/code protection .png', description: 'Application security' }
];

const testimonials = [
  {
    name: 'Government Agency',
    role: 'National Security',
    content: 'Their security solutions have been instrumental in protecting our critical infrastructure. The homegrown technology gives us complete confidence.',
    rating: 5
  },
  {
    name: 'Enterprise Corporation',
    role: 'IT Director',
    content: 'Outstanding support and robust security. The scalability of their solutions has been perfect for our growing organization.',
    rating: 5
  },
  {
    name: 'Financial Institution',
    role: 'Security Officer',
    content: 'The comprehensive security suite has significantly improved our threat detection and response capabilities.',
    rating: 5
  }
];

const Index = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isTestimonialsPaused, setIsTestimonialsPaused] = useState(false);
  
  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const data: any = await productsAPI.getAll();
      return (Array.isArray(data) ? data : []).map((p: any) => {
        let imageUrl = p.imageUrl || '';
        if (imageUrl && !imageUrl.startsWith('http') && imageUrl.startsWith('/')) {
          const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
          const baseUrl = API_BASE_URL.replace('/api', '');
          imageUrl = `${baseUrl}${imageUrl}`;
        }
        
        return {
          id: p._id || p.id,
          title: p.name,
          description: p.description || '',
          category: 'Documentation',
          imageUrl: imageUrl,
          requiresApproval: (p.formFields && p.formFields.length > 0) || false,
          downloadUrl: p.downloadUrl || '',
          redirectUrl: p.redirectUrl || '',
          downloadCount: 0,
          requestCount: 0,
          assignedStaff: {},
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          formFields: p.formFields || [],
        };
      });
    },
  });

  const { data: stats = [], isLoading: isLoadingStats } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      try {
        const data: any = await statsAPI.getAll(true);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Error fetching stats:', error);
        return [];
      }
    },
  });

  const { data: technologiesData = [], isLoading: isLoadingTechnologies } = useQuery({
    queryKey: ['technologies'],
    queryFn: async () => {
      try {
        const data: any = await technologiesAPI.getAll(true);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Error fetching technologies:', error);
        return [];
      }
    },
  });

  // Use API data if available, otherwise fallback to hardcoded technologies
  const displayTechnologies = technologiesData.length > 0 ? technologiesData : technologies;

  const { data: testimonials = [], isLoading: isLoadingTestimonials } = useQuery({
    queryKey: ['testimonials'],
    queryFn: async () => {
      try {
        const data: any = await testimonialsAPI.getAll(true);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Error fetching testimonials:', error);
        return [];
      }
    },
  });

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleSuccess = () => {
    setSelectedProducts([]);
  };

  const handleRequestProduct = (product: Product) => {
    if (!selectedProducts.find((p) => p.id === product.id)) {
      setSelectedProducts([...selectedProducts, product]);
    }
    setModalOpen(true);
  };

  const handleRemoveProduct = (productId: string) => {
    setSelectedProducts(selectedProducts.filter((p) => p.id !== productId));
  };

  // Duplicate technologies for infinite scroll
  const duplicatedTechnologies = displayTechnologies.length > 0 
    ? [...displayTechnologies, ...displayTechnologies, ...displayTechnologies]
    : [];

  // Duplicate testimonials for infinite scroll (only if more than 3)
  const duplicatedTestimonials = testimonials.length > 3 
    ? [...testimonials, ...testimonials, ...testimonials]
    : testimonials;

  // Auto-scroll effect for technologies with infinite loop
  useEffect(() => {
    if (displayTechnologies.length === 0) return;
    
    const container = document.getElementById('tech-scroll-inner');
    if (!container) return;

    const cardWidth = 400; // Logo width + gap + padding (larger logos need more space)
    const singleSetWidth = displayTechnologies.length * cardWidth;
    let scrollPosition = 0;

    const scroll = () => {
      if (!isPaused && container) {
        scrollPosition += 0.5;
        if (scrollPosition >= singleSetWidth) {
          scrollPosition = 0;
        }
        container.style.transform = `translateX(-${scrollPosition}px)`;
      }
      requestAnimationFrame(scroll);
    };

    const animationId = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(animationId);
  }, [isPaused, displayTechnologies.length]);

  // Auto-scroll effect for testimonials with infinite loop (only if more than 3)
  useEffect(() => {
    if (testimonials.length === 0 || testimonials.length <= 3) return;
    
    const container = document.getElementById('testimonials-scroll-inner');
    if (!container) return;

    const cardWidth = 400; // Card width + gap
    const singleSetWidth = testimonials.length * cardWidth;
    let scrollPosition = 0;

    const scroll = () => {
      if (!isTestimonialsPaused && container) {
        scrollPosition += 0.5;
        if (scrollPosition >= singleSetWidth) {
          scrollPosition = 0;
        }
        container.style.transform = `translateX(-${scrollPosition}px)`;
      }
      requestAnimationFrame(scroll);
    };

    const animationId = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(animationId);
  }, [isTestimonialsPaused, testimonials.length]);

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden min-h-screen flex items-center bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
        {/* Animated Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, white 1px, transparent 0)`,
            backgroundSize: '40px 40px'
          }}></div>
        </div>

        {/* Video Background with Overlay */}
        <div className="absolute inset-0 z-0">
          <video
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          >
            <source src="/logos/3125427-uhd_3840_2160_25fps.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900/90 via-blue-900/80 to-slate-900/90"></div>
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Side - Content */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center lg:text-left space-y-8"
            >
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              >
                <Badge className="mb-4 bg-blue-500/20 text-blue-300 border-blue-400/30 px-4 py-1.5 text-sm">
                  Enterprise Security Solutions
                </Badge>
                <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white mb-6">
                  Secure Your
                  <span className="block bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">
                    Digital Future
                  </span>
                </h1>
                <p className="text-xl sm:text-2xl text-slate-300 leading-relaxed max-w-2xl">
                  Advanced cybersecurity solutions designed to protect national interests and critical infrastructure. 
                  Trust our homegrown technology to safeguard your systems.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="flex flex-col sm:flex-row gap-4 pt-4"
              >
                <Button 
                  variant="default" 
                  size="lg" 
                  className="px-8 py-6 text-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white shadow-lg shadow-blue-500/50"
                  asChild
                >
                  <a href="#products">
                    Explore Products
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </a>
                </Button>
                <Button 
                  variant="outline" 
                  size="lg" 
                  className="px-8 py-6 text-lg border-2 border-slate-400 text-slate-200 hover:bg-slate-800/50"
                  asChild
                >
                  <a href="/track">Track Request</a>
                </Button>
              </motion.div>

              {/* Stats */}
              {isLoadingStats ? (
                <div className="flex items-center justify-center pt-8">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                </div>
              ) : stats.length > 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.6 }}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-8"
                >
                  {stats.map((stat: any, index: number) => {
                    const IconComponent = iconMap[stat.icon] || TrendingUp;
                    return (
                      <div key={stat._id || stat.id || index} className="text-center lg:text-left">
                        <div className="flex items-center justify-center lg:justify-start gap-2 mb-2">
                          <IconComponent className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                          <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">{stat.value}</p>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400">{stat.label}</p>
                      </div>
                    );
                  })}
                </motion.div>
              ) : null}
            </motion.div>

            {/* Right Side - Logo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="flex justify-center lg:justify-end"
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 blur-3xl rounded-full"></div>
                <img 
                  src="/logos/mian logo.png" 
                  alt="Company Logo" 
                  className="relative max-w-full h-auto object-contain drop-shadow-2xl"
                  style={{ maxHeight: '70vh', width: 'auto' }}
                />
              </div>
            </motion.div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 0.5 }}
          className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
        >
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-6 h-10 border-2 border-slate-400 rounded-full flex justify-center"
          >
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="w-1 h-3 bg-slate-400 rounded-full mt-2"
            />
          </motion.div>
        </motion.div>
      </section>

      {/* Products Section */}
      <section id="products" className="py-32 relative bg-gradient-to-b from-slate-50 via-white to-white dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 overflow-hidden">
        {/* Enhanced background pattern with gradient overlay */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
            backgroundSize: '40px 40px'
          }}></div>
          {/* Gradient accents */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 dark:bg-blue-500/10 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/5 dark:bg-cyan-500/10 rounded-full blur-3xl"></div>
        </div>
        
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="mb-16 text-center"
          >
            {/* Enhanced Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 mb-6"
            >
             
            </motion.div>
            
            {/* Enhanced Title with decorative elements */}
            <div className="relative mb-6">
              <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 dark:from-white dark:via-slate-100 dark:to-white bg-clip-text text-transparent leading-tight">
                Explore Our Security Products
              </h2>
              {/* Decorative underline */}
              <div className="flex items-center justify-center gap-3 mt-4">
                <div className="h-px w-16 bg-gradient-to-r from-transparent via-blue-500/60 to-blue-500/60"></div>
                <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-cyan-500"></div>
                <div className="h-px w-8 bg-gradient-to-r from-blue-500/60 via-cyan-500/60 to-blue-500/60"></div>
                <div className="w-2 h-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500"></div>
                <div className="h-px w-16 bg-gradient-to-l from-transparent via-cyan-500/60 to-cyan-500/60"></div>
              </div>
            </div>
            
            {/* Enhanced Description */}
            <p className="text-xl sm:text-2xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed font-light">
              Browse our comprehensive range of enterprise security solutions and documentation
            </p>
          </motion.div>

          {/* Product Grid */}
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
            </div>
          ) : error ? (
            <div className="py-20 text-center">
              <p className="text-destructive text-lg">Failed to load products. Please try again later.</p>
            </div>
          ) : (
            <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
              >
                <ProductCard product={product} onRequest={handleRequestProduct} />
              </motion.div>
            ))}
          </div>

          {products.length === 0 && (
                <div className="py-20 text-center">
                  <p className="text-slate-500 dark:text-slate-400 text-lg">No products available at the moment.</p>
            </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Technology Showcase */}
      <section className="py-20 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-semibold mb-3 text-slate-900 dark:text-white">
              Our Security Products
            </h2>
            {/* Decorative Line */}
            <div className="mb-6 flex items-center justify-center gap-3">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-blue-500/40"></div>
              <div className="w-1 h-1 rounded-full bg-blue-500/60"></div>
              <div className="h-px w-8 bg-gradient-to-r from-blue-500/40 to-cyan-500/40"></div>
              <div className="w-1 h-1 rounded-full bg-cyan-500/60"></div>
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-cyan-500/40"></div>
            </div>
            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              Enterprise-grade security solutions for comprehensive protection
            </p>
          </div>

          {/* Technology Grid */}
          {isLoadingTechnologies ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
            </div>
          ) : displayTechnologies.length > 0 ? (
              <div 
                className="relative"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                {/* Fade Overlays */}
                <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-white via-white to-transparent dark:from-slate-900 dark:via-slate-900 z-10 pointer-events-none"></div>
                <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-white via-white to-transparent dark:from-slate-900 dark:via-slate-900 z-10 pointer-events-none"></div>

                {/* Scrollbar Indicator - Just for show */}
                <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 z-20 pointer-events-none">
                  <div className="flex items-center gap-2">
                    <div className="h-0.5 w-16 bg-gradient-to-r from-transparent via-slate-400/50 to-slate-400/50 dark:via-slate-500/50 dark:to-slate-500/50"></div>
                    <div className="h-1.5 w-1.5 rounded-full bg-slate-400/60 dark:bg-slate-500/60 animate-pulse"></div>
                    <div className="h-0.5 w-16 bg-gradient-to-l from-transparent via-slate-400/50 to-slate-400/50 dark:via-slate-500/50 dark:to-slate-500/50"></div>
                  </div>
                </div>

                <div 
                  id="tech-scroll-container"
                  className="overflow-x-hidden"
                >
                  <div 
                    id="tech-scroll-inner"
                    className="flex gap-12 sm:gap-16 min-w-max"
                    style={{ willChange: 'transform' }}
                  >
                    {duplicatedTechnologies.map((tech: any, index: number) => (
                      <motion.div
                        key={tech._id || tech.id || index}
                        initial={{ opacity: 0, scale: 0.9 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="group flex-shrink-0 flex items-center justify-center px-4"
                      >
                        {/* Logo Only */}
                        <div className="flex items-center justify-center">
                            <img 
                              src={tech.logo} 
                              alt={tech.name}
                            className="h-32 sm:h-40 lg:h-48 w-auto object-contain opacity-70 group-hover:opacity-100 transition-opacity duration-300"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-500 dark:text-slate-400">No technologies available at the moment.</p>
            </div>
          )}
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-white dark:bg-slate-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800">
              Client Testimonials
            </Badge>
            <h2 className="text-4xl sm:text-5xl font-bold mb-4 text-slate-900 dark:text-white">
              Trusted by Industry Leaders
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              See what our clients say about our security solutions
            </p>
          </motion.div>

          {isLoadingTestimonials ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
            </div>
          ) : testimonials.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-slate-500 dark:text-slate-400">No testimonials available at the moment.</p>
            </div>
          ) : testimonials.length > 3 ? (
            // Horizontal scrolling layout (when more than 3 testimonials)
            <div 
              className="relative"
              onMouseEnter={() => setIsTestimonialsPaused(true)}
              onMouseLeave={() => setIsTestimonialsPaused(false)}
            >
              {/* Fade Overlays */}
              <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-white via-white to-transparent dark:from-slate-800 dark:via-slate-800 z-10 pointer-events-none"></div>
              <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-white via-white to-transparent dark:from-slate-800 dark:via-slate-800 z-10 pointer-events-none"></div>

              <div 
                id="testimonials-scroll-container"
                className="overflow-x-hidden"
              >
                <div 
                  id="testimonials-scroll-inner"
                  className="flex gap-6 min-w-max"
                  style={{ willChange: 'transform' }}
                >
                  {duplicatedTestimonials.map((testimonial: any, index: number) => {
                    // Construct full image URL if needed
                    let imageUrl = testimonial.imageUrl || '';
                    if (imageUrl && !imageUrl.startsWith('http') && imageUrl.startsWith('/')) {
                      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
                      const baseUrl = API_BASE_URL.replace('/api', '');
                      imageUrl = `${baseUrl}${imageUrl}`;
                    }
                    
                    return (
                      <motion.div
                        key={`${testimonial._id || testimonial.id || index}-${Math.floor(index / testimonials.length)}`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.3 }}
                        className="flex-shrink-0 w-80 sm:w-96 p-8 rounded-2xl bg-gradient-to-br from-slate-50 to-white dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 flex flex-col"
                      >
                        {/* Client Image/Logo */}
                        {imageUrl && (
                          <div className="mb-6 flex justify-center">
                            <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-lg overflow-hidden bg-white dark:bg-slate-700 border-4 border-slate-200 dark:border-slate-600 shadow-xl p-4">
                              <img 
                                src={imageUrl} 
                                alt={testimonial.name}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            </div>
                          </div>
                        )}
                        
                        <div className="flex gap-1 mb-4 justify-center">
                          {[...Array(testimonial.rating || 5)].map((_, i) => (
                            <Star key={i} className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                          ))}
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 mb-6 leading-relaxed italic flex-grow">
                          "{testimonial.content}"
                        </p>
                        <div className="text-center">
                          <p className="font-bold text-slate-900 dark:text-white">{testimonial.name}</p>
                          <p className="text-sm text-slate-600 dark:text-slate-400">{testimonial.role}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            // Grid layout (when 3 or fewer testimonials)
            <div className="grid md:grid-cols-3 gap-8">
              {testimonials.map((testimonial: any, index: number) => {
                // Construct full image URL if needed
                let imageUrl = testimonial.imageUrl || '';
                if (imageUrl && !imageUrl.startsWith('http') && imageUrl.startsWith('/')) {
                  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
                  const baseUrl = API_BASE_URL.replace('/api', '');
                  imageUrl = `${baseUrl}${imageUrl}`;
                }
                
                return (
              <motion.div
                    key={testimonial._id || testimonial.id || index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="p-8 rounded-2xl bg-gradient-to-br from-slate-50 to-white dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 flex flex-col"
                  >
                    {/* Client Image/Logo */}
                    {imageUrl && (
                      <div className="mb-6 flex justify-center">
                        <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-lg overflow-hidden bg-white dark:bg-slate-700 border-4 border-slate-200 dark:border-slate-600 shadow-xl p-4">
                          <img 
                            src={imageUrl} 
                            alt={testimonial.name}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                      </div>
                    )}
                    
                    <div className="flex gap-1 mb-4 justify-center">
                      {[...Array(testimonial.rating || 5)].map((_, i) => (
                    <Star key={i} className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                    <p className="text-slate-700 dark:text-slate-300 mb-6 leading-relaxed italic flex-grow">
                  "{testimonial.content}"
                </p>
                    <div className="text-center">
                  <p className="font-bold text-slate-900 dark:text-white">{testimonial.name}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{testimonial.role}</p>
                </div>
              </motion.div>
                );
              })}
          </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-t border-slate-200 dark:border-slate-700 relative overflow-hidden">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 opacity-5 dark:opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
            backgroundSize: '40px 40px'
          }}></div>
        </div>
        
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-8 sm:p-12 shadow-lg relative overflow-hidden">
              {/* Decorative corner accent */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-bl-full"></div>
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-cyan-500/10 to-transparent rounded-tr-full"></div>
              
              <div className="text-center mb-8 relative z-10">
                <Badge className="mb-4 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800">
                  Get Started
                </Badge>
                
                {/* Decorative Line */}
                <div className="mb-6 flex items-center justify-center gap-3">
                  <div className="h-px w-12 bg-gradient-to-r from-transparent to-blue-500/40"></div>
                  <div className="w-1 h-1 rounded-full bg-blue-500/60"></div>
                  <div className="h-px w-8 bg-gradient-to-r from-blue-500/40 to-cyan-500/40"></div>
                  <div className="w-1 h-1 rounded-full bg-cyan-500/60"></div>
                  <div className="h-px w-12 bg-gradient-to-l from-transparent to-cyan-500/40"></div>
                </div>
                
                <h2 className="text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white mb-4">
                  Get Started with Enterprise Security
                </h2>
                <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
                  Protect your critical infrastructure with our comprehensive security solutions. 
                  Request access to our products and documentation.
                </p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center relative z-10">
                <Button 
                  size="lg" 
                  className="px-8 py-6 text-base bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-md hover:shadow-lg transition-all duration-200"
                  asChild
                >
                  <a href="#products">
                    Browse Products
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </a>
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  className="px-8 py-6 text-base border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-200"
                  asChild
                >
                  <a href="/track">Track Your Request</a>
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
            {/* Company Info */}
            <div>
              <div className="mb-6">
                <img 
                  src="/logos/mian logo.png" 
                  alt="Company Logo" 
                  className="h-12 w-auto object-contain filter brightness-0 invert"
                />
              </div>
              <p className="text-slate-400 mb-6 leading-relaxed">
                The Information Network Security Administration (INSA) was established for the first time in 1999 in accordance with Council of Ministers Regulation No. 130/1999 with the aim of protecting our country's information and information infrastructure from harm.
              </p>
              <div className="flex gap-4">
                <a href="#" className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-blue-600 flex items-center justify-center transition-colors">
                  <Facebook className="h-5 w-5" />
                </a>
                <a href="#" className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-blue-600 flex items-center justify-center transition-colors">
                  <Twitter className="h-5 w-5" />
                </a>
                <a href="#" className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-blue-600 flex items-center justify-center transition-colors">
                  <Linkedin className="h-5 w-5" />
                </a>
                <a href="#" className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-blue-600 flex items-center justify-center transition-colors">
                  <Github className="h-5 w-5" />
                </a>
              </div>
            </div>

            {/* Products */}
            <div>
              <h3 className="text-white font-bold text-lg mb-6">Products</h3>
              <ul className="space-y-3">
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Gasha Antivirus</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Gasha VPN</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Gasha WAF</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Gasha WAF</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Enyuma IAM</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Biometric Solutions</a>
                </li>
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Code Protection</a>
                </li>
              </ul>
            </div>

            {/* Resources */}
            <div>
              <h3 className="text-white font-bold text-lg mb-6">Resources</h3>
              <ul className="space-y-3">
                <li>
                  <a href="#products" className="hover:text-blue-400 transition-colors">Documentation</a>
                </li>
                <li>
                  <a href="/track" className="hover:text-blue-400 transition-colors">Track Request</a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-400 transition-colors">Support Center</a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-400 transition-colors">Security Blog</a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-400 transition-colors">API Documentation</a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-400 transition-colors">System Status</a>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h3 className="text-white font-bold text-lg mb-6">Contact Us</h3>
              <ul className="space-y-4">
                <li className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                  <a href="mailto:contact@insa.gov.et" className="hover:text-blue-400 transition-colors">
                    info@security.com
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <Phone className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                  <a href="tel:+2519113717114" className="hover:text-blue-400 transition-colors">
                    +2519113717114s
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                  <span>
                  Ethiopia, Addis Ababa,<br />
                Welo Sefer China Street
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                  <span>
                    Support: 24/7<br />
                    Business Hours: Mon-Fri 9AM-5PM
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-slate-800 pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-slate-400 text-sm">
                © {new Date().getFullYear()} Security Solutions. All rights reserved.
              </p>
              <div className="flex gap-6 text-sm">
                <a href="#" className="hover:text-blue-400 transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-blue-400 transition-colors">Terms of Service</a>
                <a href="#" className="hover:text-blue-400 transition-colors">Cookie Policy</a>
                <a href="#" className="hover:text-blue-400 transition-colors">Security Policy</a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Cart */}
      {selectedProducts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-6 right-6 z-50"
        >
          <Button
            variant="default"
            size="lg"
            className="shadow-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
            onClick={() => setModalOpen(true)}
          >
            <ShoppingCart className="mr-2 h-5 w-5" />
            Request ({selectedProducts.length})
          </Button>
        </motion.div>
      )}

      <RequestModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        selectedProducts={selectedProducts}
        onRemoveProduct={handleRemoveProduct}
        onSuccess={handleSuccess}
      />
    </>
  );
};

export default Index;
