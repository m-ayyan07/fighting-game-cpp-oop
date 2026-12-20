#pragma once

#include "Fighter.h"
#include <SFML/Graphics.hpp>
#include <array>
#include <memory>
#include <optional>
#include <string>

enum class State { Menu, CharacterSelect, Fight, Pause, GameOver };

class Game {
public:
    Game();
    void run();

private:
    void processEvents();
    void update(float dt);
    void draw();
    void saveMatch(int winner);

    sf::RenderWindow m_window;
    sf::Font m_font;
    sf::Texture m_menuTexture;
    sf::Sprite m_menuSprite;
    sf::Texture m_arenaTexture;
    sf::Sprite m_arenaSprite;
    sf::Clock m_clock;
    sf::Time m_roundTime;
    sf::Clock m_roundClock;

    State m_state = State::Menu;
    int m_menuIndex = 0;
    int m_p1Selection = 0;
    int m_p2Selection = 1;
    bool m_selectingP1 = true;
    int m_winner = 0;
    int m_p1Wins = 0;
    int m_p2Wins = 0;
    bool m_matchEnded = false;

    std::unique_ptr<Fighter> m_p1;
    std::unique_ptr<Fighter> m_p2;

    void updateMenu();
    void updateCharacterSelect();
    void updateFight(float dt);
    void drawMenu();
    void drawCharacterSelect();
    void drawFight();
    void drawPause();
    void drawGameOver();
    void drawText(const std::string& text, float x, float y, unsigned size,
                  sf::Color color = sf::Color::White);
};
