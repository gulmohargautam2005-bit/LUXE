import React, { useLayoutEffect } from 'react';
import Header1 from '../../components/Header1';
import Footer1 from '../../components/Footer1';
import FAQ from '../../components/FAQ';
import { useSmoothScroll } from '../../utils/useSmoothScroll';
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const FAQPage = () => {
  useSmoothScroll();
  
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const animElements = document.querySelectorAll(".animate-on-scroll");
      animElements.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 85%",
              toggleActions: "play none none none"
            }
          }
        );
      });
    });
    return () => ctx.revert();
  }, []);

  return (
    <>
      <Header1 activePage="FAQs" />
      <div style={{ height: "96px", backgroundColor: "var(--surface)" }}></div>
      <div style={{ backgroundColor: "var(--surface)", minHeight: "60vh", padding: "48px 0" }}>
        <FAQ />
      </div>
      <Footer1 />
    </>
  );
};

export default FAQPage;
