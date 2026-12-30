#include "star_map.h"

enum { ON_THE_WAY = 1, THERE = 2 };

// 00455460
/* The camera slides faster and faster to another body, and then goes with it */
void ease_star_map_camera(T_star_map_slide *slide, float growth)
{
  double seconds = star_map_seconds;
  if (slide->body != star_map_body) {
    slide->body = star_map_body;
    slide->phase = ON_THE_WAY;
  }
  if (slide->phase == ON_THE_WAY) {
    float way[3];
    for (int i = 0; i < 3; i++) way[i] = slide->goal[i] - slide->place[i];
    double distance = length_of(way);
    if (distance != 0 && (slide->speed == 0 || seconds <= distance / slide->speed)) {
      slide->growth += growth * seconds;
      slide->speed += slide->growth * seconds;
      double step = slide->speed * seconds * .9 / distance;
      for (int i = 0; i < 3; i++) slide->place[i] += way[i] * step;
      return;
    }
    slide->phase = THERE;
    slide->growth = 0;
    slide->speed *= .8;
  }
  copy_place(slide->place, slide->goal);
}
