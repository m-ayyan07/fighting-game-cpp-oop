#include "Game.h"
#include <SFML/Window/Event.hpp>
#include <SFML/Window/Keyboard.hpp>
#include <fstream>

Game::Game()
    : m_window(sf::VideoMode({1280u, 720u}), "Fighter Arena"),
      m_menuSprite(m_menuTexture), m_arenaSprite(m_arenaTexture) {
    m_window.setFramerateLimit(60);
    m_font.openFromFile("assets/fonts/MKtitle.ttf");
    m_menuTexture.loadFromFile("assets/backgrounds/menu_background.jpg");
    m_arenaTexture.loadFromFile("assets/backgrounds/mkbattleground.png");
    m_menuSprite.setTexture(m_menuTexture);
    m_arenaSprite.setTexture(m_arenaTexture);
    m_menuSprite.setScale(sf::Vector2f(
        1280.f / m_menuTexture.getSize().x,
        720.f / m_menuTexture.getSize().y));
    m_arenaSprite.setScale(sf::Vector2f(
        1280.f / m_arenaTexture.getSize().x,
        720.f / m_arenaTexture.getSize().y));
}

void Game::run() {
    while (m_window.isOpen()) {
        processEvents();
        float dt = m_clock.restart().asSeconds();
        update(dt);
        draw();
    }
}

void Game::processEvents() {
    while (const std::optional event = m_window.pollEvent()) {
        if (event->is<sf::Event::Closed>())
            m_window.close();

        if (event->is<sf::Event::KeyPressed>() && m_state == State::Menu) {
            if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Up))
                m_menuIndex = (m_menuIndex + 2) % 3;
            if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Down))
                m_menuIndex = (m_menuIndex + 1) % 3;
            if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Enter)) {
                if (m_menuIndex == 0) m_state = State::CharacterSelect;
                if (m_menuIndex == 1) m_state = State::CharacterSelect;
                if (m_menuIndex == 2) m_window.close();
            }
        }

        if (event->is<sf::Event::KeyPressed>() && m_state == State::Pause) {
            if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Escape))
                m_state = State::Fight;
        }
    }
}

void Game::update(float dt) {
    if (m_state == State::CharacterSelect) updateCharacterSelect();
    if (m_state == State::Fight) updateFight(dt);
}

void Game::updateCharacterSelect() {
    static sf::Clock debounce;
    if (debounce.getElapsedTime().asMilliseconds() < 180) return;

    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::A)) {
        m_p1Selection = (m_p1Selection + 1) % 2;
        debounce.restart();
    }
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::D)) {
        m_p1Selection = (m_p1Selection + 1) % 2;
        debounce.restart();
    }
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Left)) {
        m_p2Selection = (m_p2Selection + 1) % 2;
        debounce.restart();
    }
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Right)) {
        m_p2Selection = (m_p2Selection + 1) % 2;
        debounce.restart();
    }
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Enter)) {
        m_p1 = std::make_unique<Fighter>(true, m_p1Selection);
        m_p2 = std::make_unique<Fighter>(false, m_p2Selection);
        m_p1Wins = 0;
        m_p2Wins = 0;
        m_matchEnded = false;
        m_roundClock.restart();
        m_state = State::Fight;
        debounce.restart();
    }
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Escape)) m_state = State::Menu;
}

void Game::updateFight(float dt) {
    if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Escape)) {
        static sf::Clock escapeClock;
        if (escapeClock.getElapsedTime().asMilliseconds() > 300) {
            m_state = State::Pause;
            escapeClock.restart();
        }
    }
    if (m_matchEnded) return;

    m_p1->update(dt);
    m_p2->update(dt);
    m_p1->setOpponentX(m_p2->x());
    m_p2->setOpponentX(m_p1->x());

    if (m_p1->isAttacking() && m_p1->attackHitbox().findIntersection(m_p2->hitbox()))
        m_p2->takeHit(m_p1->x() < m_p2->x());
    if (m_p2->isAttacking() && m_p2->attackHitbox().findIntersection(m_p1->hitbox()))
        m_p1->takeHit(m_p2->x() < m_p1->x());

    int winner = 0;
    if (!m_p1->isAlive()) winner = 2;
    if (!m_p2->isAlive()) winner = 1;

    if (winner != 0) {
        m_matchEnded = true;
        m_winner = winner;
        if (winner == 1) ++m_p1Wins; else ++m_p2Wins;
        if (m_p1Wins == 2 || m_p2Wins == 2) {
            saveMatch(m_winner);
            m_state = State::GameOver;
        } else {
            m_p1->reset();
            m_p2->reset();
            m_roundClock.restart();
            m_matchEnded = false;
        }
    }
}

void Game::saveMatch(int winner) {
    std::ofstream file("match-history.txt", std::ios::app);
    if (file) file << "Winner: Player " << winner << "\n";
}

void Game::drawText(const std::string& text, float x, float y, unsigned size, sf::Color color) {
    sf::Text label(m_font, text, size);
    label.setFillColor(color);
    label.setPosition({x, y});
    m_window.draw(label);
}

void Game::draw() {
    m_window.clear(sf::Color::Black);
    if (m_state == State::Menu) drawMenu();
    if (m_state == State::CharacterSelect) drawCharacterSelect();
    if (m_state == State::Fight) drawFight();
    if (m_state == State::Pause) { drawFight(); drawPause(); }
    if (m_state == State::GameOver) drawGameOver();
    m_window.display();
}

void Game::drawMenu() {
    m_window.draw(m_menuSprite);
    sf::RectangleShape overlay({1280.f, 720.f});
    overlay.setFillColor(sf::Color(0, 0, 0, 150));
    m_window.draw(overlay);
    drawText("FIGHTER ARENA", 405.f, 120.f, 62, sf::Color(255, 180, 40));
    const char* items[] = {"LOCAL VS - 2 PLAYERS", "FAST MATCH", "QUIT"};
    for (int i = 0; i < 3; ++i) {
        sf::Color color = i == m_menuIndex ? sf::Color(255, 205, 70) : sf::Color(220, 220, 220);
        drawText(items[i], i == m_menuIndex ? 470.f : 490.f, 300.f + i * 70.f, 30, color);
    }
    drawText("UP/DOWN + ENTER", 500.f, 650.f, 18, sf::Color(180, 180, 180));
}

void Game::drawCharacterSelect() {
    m_window.clear(sf::Color(18, 18, 28));
    drawText("SELECT YOUR FIGHTER", 430.f, 60.f, 42, sf::Color(255, 190, 50));
    drawText("PLAYER 1  A / D", 170.f, 150.f, 24, sf::Color(70, 180, 255));
    drawText("PLAYER 2  LEFT / RIGHT", 810.f, 150.f, 24, sf::Color(255, 100, 100));

    const char* names[] = {"KRATOS", "SUB-ZERO"};
    for (int i = 0; i < 2; ++i) {
        sf::RectangleShape card({300.f, 380.f});
        card.setPosition({170.f + i * 640.f, 210.f});
        card.setFillColor(i == m_p1Selection ? sf::Color(30, 80, 130, 220) : sf::Color(60, 30, 30, 220));
        card.setOutlineThickness(i == m_p1Selection ? 5.f : 2.f);
        card.setOutlineColor(i == m_p1Selection ? sf::Color(80, 190, 255) : sf::Color(120, 120, 120));
        m_window.draw(card);
        drawText(names[i], 220.f + i * 640.f, 560.f, 28, sf::Color::White);
    }

    drawText("ENTER TO FIGHT", 525.f, 650.f, 24, sf::Color(255, 205, 70));
}

void Game::drawFight() {
    m_window.draw(m_arenaSprite);
    if (!m_p1 || !m_p2) return;

    sf::RectangleShape p1Back({380.f, 24.f});
    p1Back.setPosition({40.f, 40.f});
    p1Back.setFillColor(sf::Color(30, 30, 30));
    m_window.draw(p1Back);
    sf::RectangleShape p1Health({380.f * m_p1->health() / 100.f, 24.f});
    p1Health.setPosition({40.f, 40.f});
    p1Health.setFillColor(sf::Color(70, 190, 255));
    m_window.draw(p1Health);

    sf::RectangleShape p2Back({380.f, 24.f});
    p2Back.setPosition({860.f, 40.f});
    p2Back.setFillColor(sf::Color(30, 30, 30));
    m_window.draw(p2Back);
    sf::RectangleShape p2Health({380.f * m_p2->health() / 100.f, 24.f});
    p2Health.setPosition({860.f, 40.f});
    p2Health.setFillColor(sf::Color(255, 90, 90));
    m_window.draw(p2Health);

    drawText("P1", 40.f, 68.f, 20, sf::Color(140, 210, 255));
    drawText("P2", 1190.f, 68.f, 20, sf::Color(255, 150, 150));
    drawText(std::to_string(m_p1Wins) + "  -  " + std::to_string(m_p2Wins), 610.f, 38.f, 26);
    m_p1->draw(m_window);
    m_p2->draw(m_window);
}

void Game::drawPause() {
    sf::RectangleShape overlay({1280.f, 720.f});
    overlay.setFillColor(sf::Color(0, 0, 0, 190));
    m_window.draw(overlay);
    drawText("PAUSED", 520.f, 230.f, 54, sf::Color(255, 195, 55));
    drawText("ESC - RESUME", 525.f, 330.f, 24);
    drawText("P1: A D MOVE | W JUMP | F ATTACK", 350.f, 420.f, 20);
    drawText("P2: ARROWS MOVE/JUMP | / ATTACK", 380.f, 460.f, 20);
}

void Game::drawGameOver() {
    m_window.clear(sf::Color(10, 10, 18));
    drawText("MATCH COMPLETE", 430.f, 170.f, 48, sf::Color(255, 190, 50));
    drawText("PLAYER " + std::to_string(m_winner) + " WINS!", 470.f, 280.f, 44, sf::Color::White);
    drawText("ENTER - REMATCH", 510.f, 430.f, 24, sf::Color(255, 205, 70));
    drawText("ESC - MAIN MENU", 520.f, 480.f, 24, sf::Color(190, 190, 190));

    static sf::Clock gameOverKey;
    if (gameOverKey.getElapsedTime().asMilliseconds() > 300) {
        if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Enter)) {
            m_p1->reset();
            m_p2->reset();
            m_p1Wins = 0;
            m_p2Wins = 0;
            m_matchEnded = false;
            m_roundClock.restart();
            m_state = State::Fight;
            gameOverKey.restart();
        }
        if (sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Escape)) {
            m_state = State::Menu;
            gameOverKey.restart();
        }
    }
}
