package demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class CalculatorTest {

    private final Calculator calculator = new Calculator();

    @Test
    void shouldAdd() {
        assertEquals(5, calculator.add(2, 3));
    }

    @Test
    void shouldSubtract() {
        assertEquals(-1, calculator.subtract(2, 3));
    }

    @Test
    void shouldMultiply() {
        assertEquals(6, calculator.multiply(2, 3));
    }

    @Test
    void shouldDivide() {
        assertEquals(2, calculator.divide(6, 3));
    }

    @Test
    void shouldRejectDivisionByZero() {
        assertThrows(IllegalArgumentException.class, () -> calculator.divide(1, 0));
    }
}
