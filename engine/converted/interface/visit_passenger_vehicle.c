#include "panels.h"

// 004a14b0
/* Right click on a passenger button: go to the next boat or balloon carrying that class */
void visit_passenger_vehicle(T_button *button)
{
  focus_next_vehicle(button->key > 7 ? 3 : 1, button->key % 8);
}
