package com.ems.controller;

import com.ems.entity.Employee;
import com.ems.entity.Salary;
import com.ems.exception.ResourceNotFoundException;
import com.ems.repository.EmployeeRepository;
import com.ems.repository.SalaryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/salaries")
public class SalaryController {
    private final SalaryRepository salaryRepository;
    private final EmployeeRepository employeeRepository;

    public SalaryController(SalaryRepository salaryRepository, EmployeeRepository employeeRepository) {
        this.salaryRepository = salaryRepository;
        this.employeeRepository = employeeRepository;
    }

    @PostMapping
    public ResponseEntity<Salary> createSalary(@RequestBody Map<String, Object> body) {
        Long empId = Long.valueOf(String.valueOf(body.get("employee_id")));
        Employee emp = employeeRepository.findById(empId)
            .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + empId));

        Salary salary = new Salary();
        salary.setEmployee(emp);
        salary.setBasicSalary(new BigDecimal(String.valueOf(body.get("basic_salary"))));
        salary.setAllowances(new BigDecimal(String.valueOf(body.getOrDefault("allowances", "0"))));
        salary.setDeductions(new BigDecimal(String.valueOf(body.getOrDefault("deductions", "0"))));
        salary.setPaymentDate(LocalDate.parse(String.valueOf(body.get("payment_date"))));
        salary.computeNetSalary();

        return ResponseEntity.status(HttpStatus.CREATED).body(salaryRepository.save(salary));
    }

    @GetMapping
    public List<Salary> getAll() {
        return salaryRepository.findAllByOrderByPaymentDateDescIdDesc();
    }

    @GetMapping("/employee/{employeeId}")
    public List<Salary> getByEmployee(@PathVariable Long employeeId, Authentication auth) {
        boolean isAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        Employee emp = employeeRepository.findById(employeeId)
            .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + employeeId));

        if (!isAdmin && (!emp.getEmail().equalsIgnoreCase(auth.getName()) || !emp.isSalaryVisible())) {
            throw new AccessDeniedException("Unauthorized access to salary records.");
        }
        return salaryRepository.findByEmployeeIdOrderByPaymentDateDesc(employeeId);
    }
}
