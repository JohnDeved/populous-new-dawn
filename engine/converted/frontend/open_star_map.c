#include "star_map.h"

// A sixteenth of a degree further around the circle
#define COS_STEP 0.9999994050441616
#define SIN_STEP 0.001090830565542944

SMALL void make_circle(void)
{
  double cosine = 1, sine = 0;
  for (int i = 0; i < 5760; i++) {
    star_map_cosines[i] = cosine;
    star_map_sines[i] = sine;
    double next = cosine * COS_STEP - sine * SIN_STEP;
    sine = sine * COS_STEP + cosine * SIN_STEP;
    cosine = next;
  }
}

// 00410fd0
/* Set the star map up, each time it opens */
void open_star_map(void)
{
  star_map_flags &= ~(PALETTE | CLOSING_IN | START);
  star_map_handlers[0] = star_map_key;
  star_map_handlers[1] = star_map_mouse;
  if (star_map_circle_missing) {
    star_map_circle_missing = 0;
    make_circle();
  }
  reset_star_map_camera();
  load_star_map_data();
  load_star_map_panel();
  load_star_map_planet(star_map_bodies[star_map_next].level);
}
